//go:build integration

package integration

import (
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountsubmission"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/privacy"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/sitecontent"
)

// Card #934: a proposal an earlier release left open on a submission that is over
// has no step left that closes it, and must not hold the seller's erasure for good.
func TestPrivacyUnansweredProposalHoldsOnlyWithItsSubmission(t *testing.T) {
	f := resaleAgreementDB(t, "consignment", true, false)
	ctx := t.Context()
	client, seller, staff := f.base.auth.client, f.base.other, f.base.admin
	// The media fixture audits with the real clock; erasure must come after it.
	f.base.auth.clock.Store(max(f.base.auth.clock.Load(), time.Now().Add(time.Second).Unix()))
	now := func() time.Time { return time.Unix(f.base.auth.clock.Load(), 0) }
	if err := client.SellerOffer.UpdateOneID(f.offer.ID).SetState("offered").ClearAcceptedAt().SetActiveSubmissionID(f.offer.SubmissionID).Exec(ctx); err != nil {
		t.Fatal(err)
	}
	executeSQL(t, f.base.auth.db, "UPDATE account_listings SET state='withdrawn' WHERE id=?", f.listing.ID)
	executeSQL(t, f.base.auth.db, "UPDATE conversations SET state='resolved' WHERE user_id=?", seller.User.ID)
	policy, err := sitecontent.New(client, f.base.auth.service, now).Save(ctx, staff, "retention", sitecontent.Input{Data: retentionData(), Label: "unanswered", Publish: true})
	if err != nil {
		t.Fatal(err)
	}
	store := privacy.New(client, f.base.auth.service, now)
	request, err := store.Request(ctx, seller, privacy.RequestInput{PolicyID: policy.ReleaseID, Accept: true})
	if err != nil {
		t.Fatal(err)
	}
	for _, step := range []struct {
		state accountsubmission.State
		want  string
	}{
		{accountsubmission.StateApprovedPendingTerms, "held"},
		{accountsubmission.StateNeedsInformation, "held"},
		{accountsubmission.StateRejected, "reviewed"},
		{accountsubmission.StateWithdrawn, "reviewed"},
	} {
		if err = client.AccountSubmission.UpdateOneID(f.offer.SubmissionID).SetState(step.state).Exec(ctx); err != nil {
			t.Fatal(err)
		}
		request, err = store.Update(ctx, staff, request.ID, true, privacy.Change{Version: request.Version, Action: "review", PolicyID: policy.ReleaseID})
		if err != nil || request.State != step.want {
			t.Fatal(step.state, request.State, err)
		}
	}
}
