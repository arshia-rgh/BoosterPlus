//go:build integration

package integration

import (
	"encoding/json"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/review"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/reviewrevision"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/orders"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/privacy"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/privacyjournal"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/reviews"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/sitecontent"
)

// Card #218: an approved erasure takes the review text out of every read, history included.
func TestPrivacyErasureRemovesReviewText(t *testing.T) {
	f := reviewDB(t)
	ctx := t.Context()
	const private = "Synthetic private words"
	saveReview := func(paid orders.Detail) reviews.View {
		input := f.feedback()
		input.Body = private + " in the body"
		input.Answers = catalog.Answers{"communication": json.RawMessage(`"` + private + `"`)}
		saved, err := f.reviews.Save(ctx, f.buyer, paid.Order.ID, input)
		if err != nil {
			t.Fatal(err)
		}
		return saved
	}
	published := f.publish(t, saveReview(f.completed(t)))
	published, err := f.reviews.Moderate(ctx, f.admin, published.Review.ID, "respond", reviews.Action{Version: published.Review.Version, PolicyChecked: true, Response: "Synthetic staff reply"})
	if err != nil {
		t.Fatal(err)
	}
	pending := saveReview(f.completed(t))
	pending, err = f.reviews.Moderate(ctx, f.admin, pending.Review.ID, "reject", reviews.Action{Version: pending.Review.Version, ReasonCode: "privacy", Note: "Synthetic staff note"})
	if err != nil {
		t.Fatal(err)
	}
	// Someone else's review stays as it is.
	buyer := f.buyer
	f.buyer = f.other
	other := f.completed(t)
	kept, err := f.reviews.Save(ctx, f.other, other.Order.ID, f.feedback())
	if err != nil {
		t.Fatal(err)
	}
	kept = f.publish(t, kept)
	f.buyer = buyer

	now := func() time.Time { return time.Unix(f.auth.clock.Load(), 0) }
	owner := privacyOwner(t, f.orderFixture)
	policy, err := sitecontent.New(f.auth.client, f.auth.service, now).Save(ctx, owner, "retention", sitecontent.Input{Data: retentionData(), Label: "review-erasure", Publish: true})
	if err != nil {
		t.Fatal(err)
	}
	executeSQL(t, f.auth.db, "UPDATE conversations SET state='resolved' WHERE user_id=?", buyer.User.ID)
	journal := &recoveryJournal{}
	store := privacy.New(f.auth.client, f.auth.service, now).WithRecoveryJournal(journal)
	row, err := store.Request(ctx, buyer, privacy.RequestInput{PolicyID: policy.ReleaseID, Accept: true})
	if err != nil {
		t.Fatal(err)
	}
	for _, action := range []string{"review", "erase", "finalize"} {
		row, err = store.Update(ctx, owner, row.ID, true, privacy.Change{Version: row.Version, Action: action, PolicyID: policy.ReleaseID})
		if err != nil {
			t.Fatal(action, err)
		}
	}
	if row.State != "completed" || strings.Join(journal.actions, ",") != "erase_intent,erased" {
		t.Fatal("erasure evidence", row.State, journal.actions)
	}

	feed, err := f.reviews.Public(ctx, f.game.Slug, "", "", "", "")
	if err != nil || feed.Count != 1 || feed.RatingSum != kept.Review.Rating || len(feed.Items) != 1 || feed.Items[0].ID != kept.Review.ID || feed.Items[0].Body != kept.Body {
		t.Fatal("public feed after erasure", feed.Count, feed.RatingSum, err)
	}
	showcase, err := f.reviews.Showcase(ctx)
	if err != nil || len(showcase.Items) != 1 || showcase.Items[0].Review.ID != kept.Review.ID {
		t.Fatal("showcase after erasure", len(showcase.Items), err)
	}
	for _, before := range []reviews.View{published, pending} {
		id := before.Review.ID
		current, getErr := f.auth.client.Review.Get(ctx, id)
		if getErr != nil || current.State != review.StateWithdrawn || current.PublishedAt != nil || current.Version != before.Review.Version+1 {
			t.Fatal("review not taken down", getErr)
		}
		revisions, listErr := f.auth.client.ReviewRevision.Query().Where(reviewrevision.ReviewIDEQ(id)).Order(ent.Asc(reviewrevision.FieldVersion)).All(ctx)
		if listErr != nil || len(revisions) != current.Version {
			t.Fatal("review history lost a record", len(revisions), listErr)
		}
		raw, marshalErr := json.Marshal(map[string]any{"review": current, "revisions": revisions})
		if marshalErr != nil || strings.Contains(string(raw), private) {
			t.Fatal("review text survived the erasure", marshalErr)
		}
		// The written policy keeps staff evidence, privately.
		if current.Response != before.Response || current.InternalReason != before.InternalReason || current.ReasonCode != before.ReasonCode || int(current.Rating) != before.Review.Rating {
			t.Fatal("erasure rewrote the moderation record")
		}
		// The last record says when the text was taken out.
		last := revisions[len(revisions)-1]
		if last.Version != current.Version || last.Action != "withdrawn" || last.State != "withdrawn" || last.ActorRole != "staff" || !strings.Contains(last.Body, "approved privacy request") {
			t.Fatal("erasure left no record", last.Version, last.Action, last.State)
		}
		if _, err = uuid.Parse(last.ID); err != nil {
			t.Fatal(err)
		}
		if _, err = f.reviews.History(ctx, owner, id, true, 0); err != nil {
			t.Fatal("staff history unreadable", err)
		}
		if _, err = f.reviews.Moderate(ctx, owner, id, "publish", reviews.Action{Version: current.Version, PolicyChecked: true, Note: "Synthetic attempt to publish an erased review."}); !errors.Is(err, reviews.ErrConflict) {
			t.Fatal("erased review published again", err)
		}
	}
	untouched, err := f.reviews.Get(ctx, owner, kept.Review.ID, true)
	if err != nil || untouched.Body != kept.Body || untouched.Review.Version != kept.Review.Version {
		t.Fatal("another customer's review changed", err)
	}
}

// A database restored from before the erasure loses the review text again.
func TestPrivacyRecoveryRemovesReviewText(t *testing.T) {
	f := reviewDB(t)
	ctx := t.Context()
	saved, err := f.reviews.Save(ctx, f.buyer, f.completed(t).Order.ID, f.feedback())
	if err != nil {
		t.Fatal(err)
	}
	saved = f.publish(t, saved)
	for range 2 {
		if err = privacy.ReplayRecovery(ctx, f.auth.client, []privacyjournal.Entry{{User: f.buyer.User.ID, Request: uuid.NewString(), Action: "erased"}}); err != nil {
			t.Fatal(err)
		}
	}
	row, err := f.auth.client.Review.Get(ctx, saved.Review.ID)
	if err != nil || row.State != review.StateWithdrawn || row.Body == saved.Body || row.Version != saved.Review.Version+1 {
		t.Fatal("restored review kept its text", err)
	}
	if feed, readErr := f.reviews.Public(ctx, f.game.Slug, "", "", "", ""); readErr != nil || feed.Count != 0 {
		t.Fatal("restored review is public", readErr)
	}
}
