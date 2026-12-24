//go:build integration

package integration

import (
	"encoding/json"
	"errors"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountsubmission"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/secretbundle"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/sellerofferevent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/resale"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/submissions"
)

func TestSellingProgressAcceptedDraftAndSecureHandover(t *testing.T) {
	f := resaleDraftDB(t, "consignment", false)
	ctx := t.Context()
	progress, err := f.resale.Progress(ctx, f.base.other, f.offer.SubmissionID, false)
	if err != nil || progress.Handover.State != "missing" || progress.ListingState != "draft" || slices.Contains(progress.Blockers, "handover") || !slices.Contains(progress.Blockers, "listing_details") {
		t.Fatal("missing actionable draft status", progress, err)
	}
	if _, err = f.resale.Progress(ctx, f.base.buyer, f.offer.SubmissionID, false); !ent.IsNotFound(err) {
		t.Fatal("foreign seller progress", err)
	}
	if _, err = f.resale.Progress(ctx, f.base.other, f.offer.SubmissionID, true); !errors.Is(err, identity.ErrForbidden) {
		t.Fatal("seller used staff progress", err)
	}
	if _, err = f.resale.ChangeOffer(ctx, f.base.admin, f.offer.ID, "verify_control", true, resale.OfferChange{Version: f.offer.Version, Note: "No ownership verification is required.", Accept: true}); !errors.Is(err, resale.ErrInvalid) {
		t.Fatal("obsolete verification still active", err)
	}

	now := time.Unix(f.base.auth.clock.Load(), 0)
	if _, err = f.resale.SubmitSellerSecret(ctx, f.base.other, f.offer.ID, resale.SecretInput{RequestKey: uuid.NewString(), Value: []byte("isolated account handover"), ExpiresAt: now.Add(time.Hour)}); err != nil {
		t.Fatal(err)
	}
	progress, err = f.resale.Progress(ctx, f.base.admin, f.offer.SubmissionID, true)
	if err != nil || progress.Handover.State != "received" || progress.Handover.Locked || slices.Contains(progress.Blockers, "handover") {
		t.Fatal("handover receipt missing", progress, err)
	}
	row, err := f.base.auth.client.SellerOffer.Get(ctx, f.offer.ID)
	if err != nil || row.ControlVerifiedAt != nil {
		t.Fatal("fabricated ownership verification", err)
	}
	product := resaleProduct()
	product.MediaIDs = []string{uuid.NewString()}
	product.CoverMediaID = product.MediaIDs[0]
	draft, err := f.resale.ChangeListing(ctx, f.base.admin, f.listing.ID, "save", resale.ListingInput{Version: f.listing.Version, Product: product})
	if err != nil {
		t.Fatal(err)
	}
	f.listing = draft
	progress, err = f.resale.Progress(ctx, f.base.other, f.offer.SubmissionID, false)
	if err != nil || !slices.Contains(progress.Blockers, "listing_images") {
		t.Fatal("unreviewed image not identified", progress, err)
	}
	if _, err = f.resale.ChangeListing(ctx, f.base.admin, f.listing.ID, "publish", resale.ListingInput{Version: f.listing.Version, Product: product, PublicReviewed: true}); err == nil {
		t.Fatal("nonexistent image published")
	}
	f.publish(t)
	progress, err = f.resale.Progress(ctx, f.base.other, f.offer.SubmissionID, false)
	if err != nil || progress.ListingState != "published" || len(progress.Blockers) != 0 || !progress.Handover.Locked {
		t.Fatal("published status incorrect", progress, err)
	}
	// Vault retention must not silently erase a recorded handover for active stock.
	if _, err = f.base.auth.client.SecretBundle.Update().Where(secretbundle.ResourceIDEQ(f.offer.ID)).SetExpiresAt(now.Add(-time.Hour)).Save(ctx); err != nil {
		t.Fatal(err)
	}
	progress, err = f.resale.Progress(ctx, f.base.other, f.offer.SubmissionID, false)
	if err != nil || progress.Handover.State != "received" {
		t.Fatal("active receipt lost", err)
	}
	paused, err := f.base.catalog.Mutate(ctx, f.base.admin, f.intake.game.ID, "pause", catalog.Change{Revision: f.intake.game.Revision})
	if err != nil {
		t.Fatal(err)
	}
	progress, err = f.resale.Progress(ctx, f.base.other, f.offer.SubmissionID, false)
	if err != nil || progress.ListingState != "unavailable" || !slices.Contains(progress.Blockers, "game_unavailable") {
		t.Fatal("paused game presented as live", progress, err)
	}
	if _, err = f.base.catalog.Mutate(ctx, f.base.admin, paused.ID, "resume", catalog.Change{Revision: paused.Revision}); err != nil {
		t.Fatal(err)
	}
	f.reserve(t)
	progress, err = f.resale.Progress(ctx, f.base.other, f.offer.SubmissionID, false)
	if err != nil || progress.ListingState != "reserved" {
		t.Fatal("reservation status missing", progress, err)
	}
}

func TestSellingProgressExpiredHandoverAndBuyFirstPayout(t *testing.T) {
	f := resaleDB(t, "buy_first")
	ctx := t.Context()
	now := time.Unix(f.base.auth.clock.Load(), 0)
	if _, err := f.base.auth.client.SecretBundle.Update().Where(secretbundle.ResourceIDEQ(f.offer.ID)).SetExpiresAt(now.Add(-time.Minute)).Save(ctx); err != nil {
		t.Fatal(err)
	}
	progress, err := f.resale.Progress(ctx, f.base.other, f.offer.SubmissionID, false)
	if err != nil || progress.Handover.State != "expired" || !slices.Contains(progress.Blockers, "seller_payment") {
		t.Fatal("expired/payment blockers missing", progress, err)
	}
	transfer := manualObligation(t, f, true)
	if _, err = f.store.RecordManualSellerPayout(ctx, f.base.admin, transfer.ID, manualInput(f, transfer)); err == nil {
		t.Fatal("expired handover allowed purchase payout")
	}
	if _, err = f.resale.SubmitSellerSecret(ctx, f.base.other, f.offer.ID, resale.SecretInput{Version: 1, RequestKey: uuid.NewString(), Value: []byte("renewed isolated access"), ExpiresAt: now.Add(time.Hour)}); err != nil {
		t.Fatal(err)
	}
	if _, err = f.store.RecordManualSellerPayout(ctx, f.base.admin, transfer.ID, manualInput(f, transfer)); err != nil {
		t.Fatal("manual payout after handover", err)
	}
	progress, err = f.resale.Progress(ctx, f.base.other, f.offer.SubmissionID, false)
	if err != nil || progress.PayoutState != "confirmed" || !progress.Handover.Locked || slices.Contains(progress.Blockers, "seller_payment") {
		t.Fatal("confirmed payout not reflected", progress, err)
	}
	if _, err = f.resale.SubmitSellerSecret(ctx, f.base.other, f.offer.ID, resale.SecretInput{Version: 2, RequestKey: uuid.NewString(), Value: []byte("changed after purchase"), ExpiresAt: now.Add(time.Hour)}); err == nil {
		t.Fatal("paid account access silently replaced")
	}
	f.publish(t)
}

func TestSellingProgressHistoricalHandoverAndReturnedAccount(t *testing.T) {
	f := resaleDB(t, "consignment")
	ctx := t.Context()
	now := time.Unix(f.base.auth.clock.Load(), 0)
	legacy := now.Add(-time.Hour)
	if _, err := f.base.auth.client.SellerOffer.UpdateOneID(f.offer.ID).SetControlVerifiedAt(legacy).Save(ctx); err != nil {
		t.Fatal(err)
	}
	progress, err := f.resale.Progress(ctx, f.base.admin, f.offer.SubmissionID, true)
	if err != nil || progress.Handover.ReceivedAt == nil || !progress.Handover.ReceivedAt.Equal(legacy) {
		t.Fatal("historical timing rewritten", err)
	}
	f.publish(t)
	order := f.reserve(t)
	// Mirror the recorded return marker; production return is separately covered by resale tests.
	reservation, err := f.base.auth.client.AccountReservation.Query().Only(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.base.auth.client.AccountReservation.UpdateOneID(reservation.ID).SetState("cancelled").ClearActiveListingID().SetUpdatedAt(now.Add(time.Second)).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err = f.base.auth.client.AccountListing.UpdateOneID(f.listing.ID).SetState("withdrawn").Save(ctx); err != nil {
		t.Fatal(err)
	}
	progress, err = f.resale.Progress(ctx, f.base.other, f.offer.SubmissionID, false)
	if err != nil || progress.Handover.State != "refresh_required" || progress.Handover.Locked {
		t.Fatal("old returned account receipt reused", progress, err)
	}
	f.base.auth.clock.Add(2)
	if _, err = f.resale.SubmitSellerSecret(ctx, f.base.other, f.offer.ID, resale.SecretInput{Version: 1, RequestKey: uuid.NewString(), Value: []byte("new access after return"), ExpiresAt: now.Add(time.Hour)}); err != nil {
		t.Fatal(err)
	}
	progress, err = f.resale.Progress(ctx, f.base.other, f.offer.SubmissionID, false)
	if err != nil || progress.Handover.State != "received" {
		t.Fatal("new return handover rejected", progress, err)
	}
	if order.Order.ID == "" {
		t.Fatal("missing reservation order")
	}
}

func TestSellerSubmissionOptionalNotesStillRequiresAuthority(t *testing.T) {
	f := submissionDB(t)
	ctx := t.Context()
	v := f.createSubmission(t)
	input := submissionEdit(v)
	input.OwnershipNotes = ""
	input.OwnershipDeclared = true
	v, err := f.intake.Edit(ctx, f.buyer, v.Submission.ID, input)
	if err != nil {
		t.Fatal(err)
	}
	bindSubmissionProfile(t, f.auth, f.intake, f.buyer, v)
	bindSubmissionVideo(t, f.auth, f.intake, f.buyer, v)
	v, err = f.intake.Transition(ctx, f.buyer, v.Submission.ID, false, "submit", submissions.Action{Version: v.Submission.Version})
	if err != nil || v.Submission.State != "submitted" {
		t.Fatal("optional notes blocked completed intake", err)
	}
}

// #571: the seller's list says where each sale stands, and the status filter
// puts a sale in one stage only.
func TestSellerListStages(t *testing.T) {
	f := resaleAgreementDB(t, "consignment", true, false)
	ctx := t.Context()
	client := f.base.auth.client
	id := f.offer.SubmissionID
	check := func(stage, offer, listing string) {
		t.Helper()
		for _, s := range []string{"draft", "review", "proposal", "listed", "sold"} {
			rows, err := f.intake.intake.List(ctx, f.base.other, false, "", "", "", s)
			if err != nil {
				t.Fatal(err)
			}
			want := 0
			if s == stage {
				want = 1
			}
			if len(rows.Items) != want {
				t.Fatalf("stage %s: filter %s returned %d", stage, s, len(rows.Items))
			}
		}
		rows, err := f.intake.intake.List(ctx, f.base.other, false, "", "", "", "")
		if err != nil || len(rows.Items) != 1 {
			t.Fatal("seller list", err)
		}
		row := rows.Items[0]
		if row.ID != id || row.Slug != f.intake.game.Slug || row.OfferState != offer || row.ListingState != listing {
			t.Fatalf("stage %s: %+v", stage, row)
		}
	}
	check("listed", "", "draft")
	f.publish(t)
	check("listed", "", "published")
	// While the game sells no accounts, neither list calls the account on sale.
	if err := client.Game.UpdateOneID(f.intake.game.ID).SetPaused(true).Exec(ctx); err != nil {
		t.Fatal(err)
	}
	check("listed", "", "unavailable")
	inventory, _, _, err := f.resale.Inventory(ctx, f.base.admin, resale.InventoryFilter{})
	if err != nil || len(inventory) != 1 || !slices.Equal(inventory[0].Blockers, []string{"game_unavailable"}) {
		t.Fatalf("staff inventory of a closed game: %+v %v", inventory, err)
	}
	if err = client.Game.UpdateOneID(f.intake.game.ID).SetPaused(false).Exec(ctx); err != nil {
		t.Fatal(err)
	}
	for _, listing := range []string{"reserved", "withdrawn"} {
		if err = client.AccountListing.UpdateOneID(f.listing.ID).SetState(listing).Exec(ctx); err != nil {
			t.Fatal(err)
		}
		check("listed", "", listing)
	}
	if err = client.AccountListing.UpdateOneID(f.listing.ID).SetState("sold").Exec(ctx); err != nil {
		t.Fatal(err)
	}
	check("sold", "", "sold")

	// The staff record names the seller; the seller's own record and the staff
	// list carry none of it.
	staff, err := f.intake.intake.Get(ctx, f.base.admin, id, true)
	if err != nil || staff.Seller == nil || staff.Seller.ID != f.base.other.User.ID || staff.SubmittedAt == nil {
		t.Fatal("staff seller link", err)
	}
	if own, ownErr := f.intake.intake.Get(ctx, f.base.other, id, false); ownErr != nil || own.Seller != nil || own.SubmittedAt != nil {
		t.Fatal("seller block in the seller's record", ownErr)
	}
	queue, err := f.intake.intake.List(ctx, f.base.admin, true, "", "", "", "")
	if err != nil || len(queue.Items) != 1 || queue.Items[0].ListingState != "" {
		t.Fatal("staff list", err)
	}

	// Back to the proposal, before the seller answered it.
	if err = client.AccountListing.DeleteOneID(f.listing.ID).Exec(ctx); err != nil {
		t.Fatal(err)
	}
	if err = client.AccountSubmission.UpdateOneID(id).SetState(accountsubmission.StateApprovedPendingTerms).Exec(ctx); err != nil {
		t.Fatal(err)
	}
	if err = client.SellerOffer.UpdateOneID(f.offer.ID).SetState("offered").ClearAcceptedAt().Exec(ctx); err != nil {
		t.Fatal(err)
	}
	check("proposal", "offered", "")
	if _, err = client.ExecContext(ctx, "UPDATE seller_offers SET expires_at=? WHERE id=?", time.Unix(f.base.auth.clock.Load(), 0).Add(-time.Minute).UTC(), f.offer.ID); err != nil {
		t.Fatal(err)
	}
	check("proposal", "expired", "")
}

// #571 (owner, 23 December 2026): a seller accepts without a note and may
// decline with an optional reason. The record still holds the exact terms, the
// time and the person, and a repeated request changes nothing.
func TestSellerDecidesWithoutANote(t *testing.T) {
	f := resaleAgreementDB(t, "consignment", true, false)
	ctx := t.Context()
	client := f.base.auth.client
	seller, id := f.base.other, f.offer.ID
	last := func(events int, action, note string) *ent.SellerOffer {
		t.Helper()
		rows, err := client.SellerOfferEvent.Query().Where(sellerofferevent.OfferIDEQ(id)).Order(ent.Asc(sellerofferevent.FieldVersion)).All(ctx)
		if err != nil || len(rows) != events {
			t.Fatalf("%d events, want %d: %v", len(rows), events, err)
		}
		if e := rows[events-1]; e.Action != action || e.Note != note || e.ActorID != seller.User.ID || e.ActorRole != "seller" || e.CreatedAt.IsZero() {
			t.Fatalf("decision record: %+v", e)
		}
		row, err := client.SellerOffer.Get(ctx, id)
		if err != nil {
			t.Fatal(err)
		}
		return row
	}
	// The fixture proposed, then accepted with no note.
	row := last(2, "offer_accept", "")
	if row.State != "accepted" || row.AcceptedAt == nil || row.AcceptedAt.Unix() != f.base.auth.clock.Load() || f.offer.Terms.Model != "consignment" || f.offer.Terms.Amount != resaleTerms("consignment").Amount {
		t.Fatalf("accepted record: %+v", row)
	}
	terms, err := json.Marshal(row.Data)
	if err != nil {
		t.Fatal(err)
	}
	for _, version := range []int{row.Version - 1, row.Version} {
		if _, err = f.resale.ChangeOffer(ctx, seller, id, "accept", false, resale.OfferChange{Version: version, Accept: true}); !errors.Is(err, resale.ErrConflict) {
			t.Fatal("repeated acceptance", err)
		}
	}
	again := last(2, "offer_accept", "")
	if data, e := json.Marshal(again.Data); e != nil || string(data) != string(terms) || !again.AcceptedAt.Equal(*row.AcceptedAt) {
		t.Fatal("a repeated request changed the accepted record", e)
	}

	events := 2
	for _, reason := range []string{"", "Too low"} {
		// Back to the open proposal.
		if err = client.AccountSubmission.UpdateOneID(f.offer.SubmissionID).SetState(accountsubmission.StateApprovedPendingTerms).Exec(ctx); err != nil {
			t.Fatal(err)
		}
		if err = client.SellerOffer.UpdateOneID(id).SetState("offered").ClearAcceptedAt().SetActiveSubmissionID(f.offer.SubmissionID).Exec(ctx); err != nil {
			t.Fatal(err)
		}
		if row, err = client.SellerOffer.Get(ctx, id); err != nil {
			t.Fatal(err)
		}
		if _, err = f.resale.ChangeOffer(ctx, f.base.admin, id, "withdraw", true, resale.OfferChange{Version: row.Version}); !errors.Is(err, resale.ErrInvalid) {
			t.Fatal("staff withdrew without a note", err)
		}
		if _, err = f.resale.ChangeOffer(ctx, seller, id, "decline", false, resale.OfferChange{Version: row.Version, Note: strings.Repeat("a", 2001)}); !errors.Is(err, resale.ErrInvalid) {
			t.Fatal("oversized reason", err)
		}
		if _, err = f.resale.ChangeOffer(ctx, seller, id, "accept", false, resale.OfferChange{Version: row.Version}); !errors.Is(err, identity.ErrForbidden) {
			t.Fatal("accepted without the tick", err)
		}
		if _, err = f.resale.ChangeOffer(ctx, seller, id, "decline", false, resale.OfferChange{Version: row.Version, Note: reason}); err != nil {
			t.Fatal(err)
		}
		if _, err = f.resale.ChangeOffer(ctx, seller, id, "decline", false, resale.OfferChange{Version: row.Version, Note: reason}); !errors.Is(err, resale.ErrConflict) {
			t.Fatal("repeated decline", err)
		}
		events++
		if row = last(events, "offer_decline", reason); row.State != "withdrawn" || row.AcceptedAt != nil {
			t.Fatalf("declined record: %+v", row)
		}
		// Both sides read who ended it, when and why; the stored state is shared
		// with a staff withdrawal.
		for _, admin := range []bool{false, true} {
			reader := seller
			if admin {
				reader = f.base.admin
			}
			views, viewErr := f.resale.Offers(ctx, reader, f.offer.SubmissionID, admin)
			if viewErr != nil || len(views) != 1 || views[0].State != "declined" || views[0].EndedAt == nil || views[0].EndedNote != reason {
				t.Fatalf("declined proposal: %+v %v", views, viewErr)
			}
			progress, progressErr := f.resale.Progress(ctx, reader, f.offer.SubmissionID, admin)
			if progressErr != nil || progress.OfferState != "declined" {
				t.Fatalf("declined progress: %+v %v", progress, progressErr)
			}
		}
	}

	// Staff send a new proposal. It waits for an answer, so a second one is
	// refused until it runs out; then the next takes its place.
	propose := func() (resale.OfferView, error) {
		parent, parentErr := client.AccountSubmission.Get(ctx, f.offer.SubmissionID)
		if parentErr != nil {
			t.Fatal(parentErr)
		}
		return f.resale.ProposeOffer(ctx, f.base.admin, parent.ID, resale.OfferInput{RequestKey: uuid.NewString(), SubmissionVersion: parent.Version, Terms: f.offer.Terms, ExpiresAt: time.Unix(f.base.auth.clock.Load(), 0).Add(time.Hour)})
	}
	second, err := propose()
	if err != nil {
		t.Fatal(err)
	}
	if _, err = propose(); !errors.Is(err, resale.ErrConflict) {
		t.Fatal("replaced a waiting proposal", err)
	}
	if _, err = client.ExecContext(ctx, "UPDATE seller_offers SET expires_at=? WHERE id=?", time.Unix(f.base.auth.clock.Load(), 0).Add(-time.Minute).UTC(), second.ID); err != nil {
		t.Fatal(err)
	}
	third, err := propose()
	if err != nil {
		t.Fatal("replace an expired proposal", err)
	}
	if _, err = f.resale.ChangeOffer(ctx, seller, second.ID, "accept", false, resale.OfferChange{Version: second.Version, Accept: true}); !errors.Is(err, resale.ErrConflict) {
		t.Fatal("accepted a replaced proposal", err)
	}
	views, err := f.resale.Offers(ctx, seller, f.offer.SubmissionID, false)
	if err != nil || len(views) != 3 {
		t.Fatal(len(views), err)
	}
	for _, view := range views {
		want := map[string]string{id: "declined", second.ID: "expired", third.ID: "offered"}[view.ID]
		if view.State != want {
			t.Fatalf("%s is %q, want %q", view.ID, view.State, want)
		}
	}
	if _, err = f.resale.ChangeOffer(ctx, f.base.admin, third.ID, "withdraw", true, resale.OfferChange{Version: third.Version, Note: "Replaced by new terms"}); err != nil {
		t.Fatal(err)
	}
	if views, err = f.resale.Offers(ctx, seller, f.offer.SubmissionID, false); err != nil {
		t.Fatal(err)
	}
	// "The seller sees your reason." is what the staff page promises.
	told := false
	for _, view := range views {
		told = told || view.ID == third.ID && view.State == "withdrawn" && view.EndedNote == "Replaced by new terms"
	}
	if !told {
		t.Fatalf("staff withdrawal: %+v", views)
	}
}

// #934 (owner, 24 December 2026): a proposal nobody answered closes with its
// submission's next step, and its history says why. The old price can't be
// accepted later, and staff can send new terms at once.
func TestOpenProposalClosesWhenItsSubmissionMovesOn(t *testing.T) {
	f := resaleAgreementDB(t, "consignment", true, false)
	ctx := t.Context()
	client, id, submission := f.base.auth.client, f.offer.ID, f.offer.SubmissionID
	seller, staff := f.base.other, f.base.admin
	const note = "Synthetic review of an open proposal."
	now := func() time.Time { return time.Unix(f.base.auth.clock.Load(), 0) }
	parentRow := func() *ent.AccountSubmission {
		t.Helper()
		parent, err := client.AccountSubmission.Get(ctx, submission)
		if err != nil {
			t.Fatal(err)
		}
		return parent
	}
	offerRow := func(id string) *ent.SellerOffer {
		t.Helper()
		row, err := client.SellerOffer.Get(ctx, id)
		if err != nil {
			t.Fatal(err)
		}
		return row
	}
	// seed puts the fixture's proposal back to waiting, under any submission state.
	seed := func(state accountsubmission.State) {
		t.Helper()
		if err := client.AccountSubmission.UpdateOneID(submission).SetState(state).SetCurrentNote(note).Exec(ctx); err != nil {
			t.Fatal(err)
		}
		if err := client.SellerOffer.UpdateOneID(id).SetState("offered").ClearAcceptedAt().SetActiveSubmissionID(submission).Exec(ctx); err != nil {
			t.Fatal(err)
		}
	}
	accept := func() error {
		t.Helper()
		_, err := f.resale.ChangeOffer(ctx, seller, id, "accept", false, resale.OfferChange{Version: offerRow(id).Version, Accept: true})
		return err
	}
	step := func(who *identity.Principal, admin bool, action, state string) {
		t.Helper()
		v, err := f.intake.intake.Transition(ctx, who, submission, admin, action, submissions.Action{Version: parentRow().Version, Note: note})
		if err != nil || v.Submission.State != state {
			t.Fatal(action, v.Submission.State, err)
		}
	}
	events := func() []*ent.SellerOfferEvent {
		t.Helper()
		rows, err := client.SellerOfferEvent.Query().Where(sellerofferevent.OfferIDEQ(id)).Order(ent.Asc(sellerofferevent.FieldVersion)).All(ctx)
		if err != nil {
			t.Fatal(err)
		}
		return rows
	}
	closed := func(before int, actor *identity.Principal, role, reason string) {
		t.Helper()
		rows := events()
		if len(rows) != before+1 {
			t.Fatalf("%d events after %d", len(rows), before)
		}
		row, last := offerRow(id), rows[len(rows)-1]
		if row.State != "withdrawn" || row.ActiveSubmissionID != nil || row.AcceptedAt != nil {
			t.Fatalf("proposal still open: %+v", row)
		}
		if last.Action != "offer_closed" || last.Version != row.Version || last.ActorID != actor.User.ID || last.ActorRole != role || last.Note != reason || last.CreatedAt.Unix() != now().Unix() {
			t.Fatalf("closing record: %+v", last)
		}
		if err := accept(); !errors.Is(err, resale.ErrConflict) {
			t.Fatal("accepted a closed proposal", err)
		}
		for _, admin := range []bool{false, true} {
			reader := seller
			if admin {
				reader = staff
			}
			views, err := f.resale.Offers(ctx, reader, submission, admin)
			if err != nil || len(views) != 1 || views[0].State != "closed" {
				t.Fatalf("closed proposal: %+v %v", views, err)
			}
			progress, err := f.resale.Progress(ctx, reader, submission, admin)
			if err != nil || progress.OfferState != "closed" {
				t.Fatalf("closed progress: %+v %v", progress, err)
			}
			history, err := f.resale.OfferHistory(ctx, reader, id, admin, 0)
			if err != nil || len(history) != len(rows) || history[len(history)-1].Note != reason {
				t.Fatal("history does not say why", err)
			}
		}
	}
	const (
		asked    = "PLAYORA asked for more information, so this offer closed."
		refused  = "PLAYORA rejected the submission, so this offer closed."
		takeback = "The seller withdrew the submission, so this offer closed."
	)

	// An accepted agreement is never touched: its submission takes no more steps.
	agreed, before := offerRow(id), len(events())
	for _, action := range []string{"clarify", "reject", "withdraw"} {
		who, admin := staff, true
		if action == "withdraw" {
			who, admin = seller, false
		}
		if _, err := f.intake.intake.Transition(ctx, who, submission, admin, action, submissions.Action{Version: parentRow().Version, Note: note}); !errors.Is(err, submissions.ErrConflict) {
			t.Fatal(action, "changed an agreed sale", err)
		}
	}
	if row := offerRow(id); row.State != "accepted" || row.Version != agreed.Version || !row.AcceptedAt.Equal(*agreed.AcceptedAt) || len(events()) != before {
		t.Fatalf("accepted agreement changed: %+v", row)
	}

	// Reopened for information: closed, and it does not come back with the approval.
	seed(accountsubmission.StateApprovedPendingTerms)
	step(staff, true, "clarify", "needs_information")
	closed(before, staff, "staff", asked)
	v, err := f.intake.intake.Get(ctx, seller, submission, false)
	if err != nil {
		t.Fatal(err)
	}
	f.intake.submit(t, v)
	step(staff, true, "approve_review", "approved_pending_terms")
	if err = accept(); !errors.Is(err, resale.ErrConflict) || len(events()) != before+1 {
		t.Fatal("the old proposal came back with the approval", err)
	}
	fresh, err := f.resale.ProposeOffer(ctx, staff, submission, resale.OfferInput{RequestKey: uuid.NewString(), SubmissionVersion: parentRow().Version, Terms: f.offer.Terms, ExpiresAt: now().Add(time.Hour)})
	if err != nil {
		t.Fatal("new terms after a closed proposal", err)
	}
	if err = client.SellerOffer.DeleteOneID(fresh.ID).Exec(ctx); err != nil {
		t.Fatal(err)
	}

	before = len(events())
	seed(accountsubmission.StateApprovedPendingTerms)
	step(staff, true, "reject", "rejected")
	closed(before, staff, "staff", refused)

	before = len(events())
	seed(accountsubmission.StateApprovedPendingTerms)
	step(seller, false, "withdraw", "withdrawn")
	closed(before, seller, "seller", takeback)

	// One left open by an earlier release closes with the next step, whoever takes it.
	before = len(events())
	seed(accountsubmission.StateNeedsInformation)
	if v, err = f.intake.intake.Get(ctx, seller, submission, false); err != nil {
		t.Fatal(err)
	}
	f.intake.submit(t, v)
	closed(before, seller, "seller", asked)
	before = len(events())
	seed(accountsubmission.StateSubmitted)
	step(staff, true, "approve_review", "approved_pending_terms")
	closed(before, staff, "staff", asked)

	// Until then its owner and the seller can still end it, and the note keeps
	// what staff asked for, or why they said no.
	end := func(who *identity.Principal, action string, admin bool, state accountsubmission.State) {
		t.Helper()
		seed(state)
		if _, err = f.resale.ChangeOffer(ctx, who, id, action, admin, resale.OfferChange{Version: offerRow(id).Version, Note: "Synthetic end of a held proposal."}); err != nil {
			t.Fatal(action, err)
		}
		if parent := parentRow(); parent.State != state || parent.CurrentNote != note {
			t.Fatalf("%s replaced the review note: %q %s", action, parent.CurrentNote, parent.State)
		}
	}
	end(seller, "decline", false, accountsubmission.StateRejected)
	end(staff, "withdraw", true, accountsubmission.StateNeedsInformation)

	// Time ended this one first, so it says expired.
	before = len(events())
	seed(accountsubmission.StateApprovedPendingTerms)
	if _, err = client.ExecContext(ctx, "UPDATE seller_offers SET expires_at=? WHERE id=?", now().Add(-time.Minute).UTC(), id); err != nil {
		t.Fatal(err)
	}
	step(staff, true, "reject", "rejected")
	if row := offerRow(id); row.State != "expired" || row.ActiveSubmissionID != nil || len(events()) != before {
		t.Fatalf("expired proposal: %+v", row)
	}
}
