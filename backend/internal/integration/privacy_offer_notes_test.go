//go:build integration

package integration

import (
	"encoding/json"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountsubmission"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/selleroffer"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/sellerofferevent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/privacy"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/resale"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/sitecontent"
)

// Card #927: the reasons written on sale proposals are in the seller's export
// and go with an approved erasure; the agreed terms and times stay.
func TestPrivacyCoversSaleProposalNotes(t *testing.T) {
	f := resaleAgreementDB(t, "consignment", true, false)
	ctx := t.Context()
	client := f.base.auth.client
	seller, staff, submission := f.base.other, f.base.admin, f.offer.SubmissionID
	const private = "Synthetic private reason"
	now := func() time.Time { return time.Unix(f.base.auth.clock.Load(), 0) }
	propose := func() resale.OfferView {
		t.Helper()
		parent, err := client.AccountSubmission.Get(ctx, submission)
		if err != nil {
			t.Fatal(err)
		}
		offer, err := f.resale.ProposeOffer(ctx, staff, submission, resale.OfferInput{RequestKey: uuid.NewString(), SubmissionVersion: parent.Version, Terms: f.offer.Terms, ExpiresAt: now().Add(time.Hour)})
		if err != nil {
			t.Fatal(err)
		}
		return offer
	}
	decide := func(who *identity.Principal, offer resale.OfferView, action string, admin bool) {
		t.Helper()
		if _, err := f.resale.ChangeOffer(ctx, who, offer.ID, action, admin, resale.OfferChange{Version: offer.Version, Accept: action == "accept", Note: private + ": " + action}); err != nil {
			t.Fatal(action, err)
		}
	}
	// The fixture's proposal goes back to waiting: declined, a second one is
	// withdrawn, and the seller accepts the third.
	if err := client.AccountSubmission.UpdateOneID(submission).SetState(accountsubmission.StateApprovedPendingTerms).Exec(ctx); err != nil {
		t.Fatal(err)
	}
	if err := client.SellerOffer.UpdateOneID(f.offer.ID).SetState("offered").ClearAcceptedAt().Exec(ctx); err != nil {
		t.Fatal(err)
	}
	decide(seller, f.offer, "decline", false)
	decide(staff, propose(), "withdraw", true)
	agreed := propose()
	decide(seller, agreed, "accept", false)
	executeSQL(t, f.base.auth.db, "UPDATE account_listings SET state='withdrawn',offer_id=? WHERE id=?", agreed.ID, f.listing.ID)

	// Somebody else's proposal is neither exported nor changed.
	const kept = "Synthetic reason of another seller"
	foreign, err := client.SellerOffer.Create().SetSubmissionID(uuid.NewString()).SetSellerID(f.base.buyer.User.ID).SetRequestHash(strings.Repeat("0", 64)).SetData(map[string]any{}).SetState("withdrawn").SetExpiresAt(now()).SetCreatedAt(now()).SetUpdatedAt(now()).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if err = client.SellerOfferEvent.Create().SetOfferID(foreign.ID).SetVersion(1).SetAction("offer_decline").SetActorID(f.base.buyer.User.ID).SetActorRole("seller").SetNote(kept).SetCreatedAt(now()).Exec(ctx); err != nil {
		t.Fatal(err)
	}

	read := func() ([]*ent.SellerOffer, []*ent.SellerOfferEvent) {
		t.Helper()
		offers, readErr := client.SellerOffer.Query().Where(selleroffer.SellerIDEQ(seller.User.ID)).Order(ent.Asc(selleroffer.FieldID)).All(ctx)
		if readErr != nil {
			t.Fatal(readErr)
		}
		ids := []string{}
		for _, offer := range offers {
			ids = append(ids, offer.ID)
		}
		events, readErr := client.SellerOfferEvent.Query().Where(sellerofferevent.OfferIDIn(ids...)).Order(ent.Asc(sellerofferevent.FieldOfferID), ent.Asc(sellerofferevent.FieldVersion)).All(ctx)
		if readErr != nil {
			t.Fatal(readErr)
		}
		return offers, events
	}
	offers, events := read()
	if len(offers) != 3 {
		t.Fatal("fixture proposals", len(offers))
	}

	// The media fixture audits with the real clock; erasure must come after it.
	f.base.auth.clock.Store(max(f.base.auth.clock.Load(), time.Now().Add(time.Second).Unix()))
	store := privacy.New(f.base.auth.client, f.base.auth.service, now)
	page, err := store.Export(ctx, seller, privacy.ExportInput{Section: "offers"})
	if err != nil || len(page.Records) != 3 {
		t.Fatal("proposal export", len(page.Records), err)
	}
	exported := 0
	for i, record := range page.Records {
		decisions, ok := record["events"].([]map[string]any)
		if !ok || record["id"] != offers[i].ID {
			t.Fatalf("proposal without its decisions: %+v", record)
		}
		for _, decision := range decisions {
			want := events[exported]
			if want.OfferID != offers[i].ID || decision["action"] != want.Action || decision["actor_role"] != want.ActorRole || (want.Note != "" && decision["note"] != want.Note) || len(decision) != 5 {
				t.Fatalf("exported decision %+v, stored %+v", decision, want)
			}
			exported++
		}
	}
	raw, err := json.Marshal(page)
	if err != nil {
		t.Fatal(err)
	}
	for _, action := range []string{"decline", "withdraw", "accept"} {
		if !strings.Contains(string(raw), private+": "+action) {
			t.Fatal("export lacks the reason", action)
		}
	}
	if exported != len(events) || strings.Contains(string(raw), staff.User.ID) || strings.Contains(string(raw), kept) {
		t.Fatal("export incomplete or shows somebody else", exported, len(events))
	}

	policy, err := sitecontent.New(f.base.auth.client, f.base.auth.service, now).Save(ctx, staff, "retention", sitecontent.Input{Data: retentionData(), Label: "offer-notes", Publish: true})
	if err != nil {
		t.Fatal(err)
	}
	executeSQL(t, f.base.auth.db, "UPDATE conversations SET state='resolved' WHERE user_id=?", seller.User.ID)
	request, err := store.Request(ctx, seller, privacy.RequestInput{PolicyID: policy.ReleaseID, Accept: true})
	if err != nil {
		t.Fatal(err)
	}
	for _, action := range []string{"review", "erase"} {
		request, err = store.Update(ctx, staff, request.ID, true, privacy.Change{Version: request.Version, Action: action, PolicyID: policy.ReleaseID})
		if err != nil {
			t.Fatal(action, err)
		}
	}
	if request.State != "erased_pending_files" {
		t.Fatal("not erased", request.State)
	}

	offersAfter, eventsAfter := read()
	// Terms, states, times and versions: byte for byte what was agreed.
	before, err := json.Marshal(offers)
	if err != nil {
		t.Fatal(err)
	}
	after, err := json.Marshal(offersAfter)
	if err != nil || string(before) != string(after) {
		t.Fatal("erasure changed the agreed terms", err)
	}
	if len(eventsAfter) != len(events) {
		t.Fatal("erasure removed decisions", len(eventsAfter))
	}
	for i, event := range eventsAfter {
		if events[i].Note != "" && event.Note != "[Removed following an approved privacy request]" {
			t.Fatal("note survived the erasure", event.Action, event.ActorRole)
		}
		event.Note = events[i].Note
		if got, want := event.String(), events[i].String(); got != want {
			t.Fatal("erasure changed more than the reason", got, want)
		}
	}
	if other, readErr := client.SellerOfferEvent.Query().Where(sellerofferevent.OfferIDEQ(foreign.ID)).Only(ctx); readErr != nil || other.Note != kept {
		t.Fatal("another seller's reason changed", readErr)
	}
}
