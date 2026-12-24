//go:build integration

package integration

import (
	"encoding/json"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/availabilitydelivery"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/ordercontract"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/accountpricing"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/availability"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/orders"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/resale"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/reviews"
)

func TestAccountFavoritesCriteriaAlertsAndConsent(t *testing.T) {
	f := resaleDB(t, "consignment")
	ctx := t.Context()
	alerts, err := availability.New(f.base.auth.client, f.base.auth.service, "http://localhost", func() time.Time { return time.Unix(f.base.auth.clock.Load(), 0) })
	if err != nil {
		t.Fatal(err)
	}
	input := availability.SubscribeInput{Slug: f.intake.game.Slug, Account: &availability.AccountCriteria{Region: resaleProduct().Region, Rank: "synthetic rank", Currency: "USD", MaxAmount: 100000}, Accept: true, ConsentVersion: availability.ConsentVersion}
	subscribed, err := alerts.Subscribe(ctx, f.base.buyer, input)
	if err != nil || subscribed.Available || subscribed.Account == nil {
		t.Fatal("criteria consent", err)
	}
	if _, err = alerts.Change(ctx, f.base.other, subscribed.ID, availability.ChangeInput{Version: subscribed.Version}); err == nil {
		t.Fatal("foreign consent mutation")
	}
	bad := input
	bad.Account = &availability.AccountCriteria{Currency: "USD", MaxAmount: -1}
	if _, err = alerts.Subscribe(ctx, f.base.buyer, bad); err == nil {
		t.Fatal("negative criteria price")
	}
	f.publish(t)
	if err = alerts.Reconcile(ctx); err != nil {
		t.Fatal(err)
	}
	deliveries, err := f.base.auth.client.AvailabilityDelivery.Query().Where(availabilitydelivery.SubscriptionIDEQ(subscribed.ID)).All(ctx)
	if err != nil || len(deliveries) != 1 {
		t.Fatal("opening delivery", len(deliveries), err)
	}
	if err = alerts.Reconcile(ctx); err != nil {
		t.Fatal(err)
	}
	count, err := f.base.auth.client.AvailabilityDelivery.Query().Where(availabilitydelivery.SubscriptionIDEQ(subscribed.ID)).Count(ctx)
	if err != nil || count != 1 {
		t.Fatal("duplicate opening", err)
	}
	// Card #928 (owner, 23 December 2026: "Yes, separate card" to end repeated
	// alert emails): an unchanged account published again is no news; one that
	// left the sale and came back is.
	for _, step := range []struct {
		action string
		want   int
	}{{"publish", 1}, {"withdraw", 1}, {"publish", 2}} {
		f.base.auth.clock.Add(1)
		f.listing, err = f.resale.ChangeListing(ctx, f.base.admin, f.listing.ID, step.action, resale.ListingInput{Version: f.listing.Version, Product: resaleProduct(), PublicReviewed: true})
		if err != nil {
			t.Fatal(err)
		}
		if err = alerts.Reconcile(ctx); err != nil {
			t.Fatal(err)
		}
		count, err = f.base.auth.client.AvailabilityDelivery.Query().Where(availabilitydelivery.SubscriptionIDEQ(subscribed.ID)).Count(ctx)
		if err != nil || count != step.want {
			t.Fatal(step.action, count, step.want, err)
		}
	}
	fresh, err := f.base.auth.client.AvailabilityDelivery.Query().Where(availabilitydelivery.SubscriptionIDEQ(subscribed.ID), availabilitydelivery.IDNEQ(deliveries[0].ID)).Only(ctx)
	if err != nil {
		t.Fatal(err)
	}
	opening, err := json.Marshal(map[string]string{"delivery_id": fresh.ID})
	if err != nil {
		t.Fatal(err)
	}
	mail := &recordingSender{}
	if err = alerts.EmailHandler(mail)(ctx, jobs.Job{Kind: "availability.email", Payload: opening}); err != nil || len(mail.messages) != 1 {
		t.Fatal("matching account email", len(mail.messages), err)
	}
	// The unsubscribe page says "account alerts": no single package to name.
	if view, linkErr := alerts.Link(ctx, linkFromMessage(t, mail.messages[0]), false); linkErr != nil || !view.Current || !view.Accounts || view.Label != "" {
		t.Fatal("account alert link", view, linkErr)
	}
	late, err := alerts.Subscribe(ctx, f.base.other, input)
	if err != nil {
		t.Fatal(err)
	}
	if err = alerts.Reconcile(ctx); err != nil {
		t.Fatal(err)
	}
	count, err = f.base.auth.client.AvailabilityDelivery.Query().Where(availabilitydelivery.SubscriptionIDEQ(late.ID)).Count(ctx)
	if err != nil || count != 0 {
		t.Fatal("pre-consent inventory emailed", err)
	}
	favorite, err := f.base.store.SaveFavorite(ctx, f.base.buyer, orders.FavoriteInput{Kind: "account", Slug: f.intake.game.Slug, Package: f.listing.ID})
	if err != nil || !favorite.Available {
		t.Fatal("account favorite", err)
	}
	same, err := f.base.store.SaveFavorite(ctx, f.base.buyer, orders.FavoriteInput{Kind: "account", Slug: f.intake.game.Slug, Package: f.listing.ID})
	if err != nil || same.ID != favorite.ID {
		t.Fatal("favorite retry", err)
	}
	f.reserve(t)
	saved, err := f.base.store.Favorites(ctx, f.base.buyer, "")
	if err != nil || len(saved.Favorites) != 1 || saved.Favorites[0].Available {
		t.Fatal("reserved favorite offered as stock", err)
	}
	raw, err := json.Marshal(map[string]string{"delivery_id": deliveries[0].ID})
	if err != nil {
		t.Fatal(err)
	}
	sender := &recordingSender{}
	if err = alerts.EmailHandler(sender)(ctx, jobs.Job{Payload: raw}); err != nil || len(sender.messages) != 0 {
		t.Fatal("stale stock email", err)
	}
	if _, err = alerts.Change(ctx, f.base.buyer, subscribed.ID, availability.ChangeInput{Version: subscribed.Version}); err != nil {
		t.Fatal(err)
	}
	raw, err = json.Marshal(saved)
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(raw), f.offer.SubmissionID) || strings.Contains(string(raw), f.base.other.User.ID) {
		t.Fatal("private seller metadata in favorite")
	}
}

// Alerts saved before ranks matched without their division (card #562) must not
// all email accounts that were on sale already.
func TestAccountAlertsStayQuietWhenMatchingWidens(t *testing.T) {
	f := resaleDB(t, "consignment")
	ctx := t.Context()
	client := f.base.auth.client
	now := func() time.Time { return time.Unix(f.base.auth.clock.Load(), 0) }
	alerts, err := availability.New(client, f.base.auth.service, "http://localhost", now)
	if err != nil {
		t.Fatal(err)
	}
	input := availability.SubscribeInput{Slug: f.intake.game.Slug, Account: &availability.AccountCriteria{Rank: "synthetic rank"}, Accept: true, ConsentVersion: availability.ConsentVersion}
	subscribed, err := alerts.Subscribe(ctx, f.base.buyer, input)
	if err != nil {
		t.Fatal(err)
	}
	old, err := alerts.Subscribe(ctx, f.base.other, input)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = client.AvailabilitySubscription.UpdateOneID(old.ID).SetConsentVersion("availability-v0").Save(ctx); err != nil {
		t.Fatal(err)
	}
	// As the exact match left it: checked at that time, nothing found or remembered.
	before := func(checked time.Time) {
		t.Helper()
		if _, err = client.AvailabilityMatch.Delete().Exec(ctx); err != nil {
			t.Fatal(err)
		}
		if err = client.AvailabilityTarget.Update().SetStockMarker("").SetAvailable(false).SetCheckedAt(checked).Exec(ctx); err != nil {
			t.Fatal(err)
		}
	}
	reconcile := func(name string, want int) {
		t.Helper()
		for range 2 {
			if err = alerts.Reconcile(ctx); err != nil {
				t.Fatal(name, err)
			}
		}
		count, countErr := client.AvailabilityDelivery.Query().Where(availabilitydelivery.SubscriptionIDEQ(subscribed.ID)).Count(ctx)
		if countErr != nil || count != want {
			t.Fatal(name, count, want, countErr)
		}
	}
	unpublished := now()
	f.base.auth.clock.Add(60)
	f.publish(t)
	f.base.auth.clock.Add(60)
	before(now())
	reconcile("account already on sale", 0)
	publish := func() {
		t.Helper()
		f.base.auth.clock.Add(60)
		f.listing, err = f.resale.ChangeListing(ctx, f.base.admin, f.listing.ID, "publish", resale.ListingInput{Version: f.listing.Version, Product: resaleProduct(), PublicReviewed: true})
		if err != nil {
			t.Fatal(err)
		}
	}
	// Card #928 (owner, 23 December 2026: "Yes, separate card"): no email for an
	// account that already fitted. Leaving the sale and coming back sends one.
	publish()
	reconcile("published again without a change", 0)
	if f.listing, err = f.resale.ChangeListing(ctx, f.base.admin, f.listing.ID, "withdraw", resale.ListingInput{Version: f.listing.Version}); err != nil {
		t.Fatal(err)
	}
	reconcile("withdrawn", 0)
	publish()
	reconcile("back on sale", 1)
	before(now())
	publish()
	reconcile("saved again without a change, already on sale before", 1)
	before(unpublished)
	reconcile("first published since the last old check", 2)
	deliveries, err := client.AvailabilityDelivery.Query().All(ctx)
	if err != nil || len(deliveries) != 2 {
		t.Fatal("outdated consent got a delivery", len(deliveries), err)
	}
	// What the exact match would have opened still sends: a game that resumed
	// leaves the account itself unchanged.
	exact, err := alerts.Subscribe(ctx, f.base.buyer, availability.SubscribeInput{Slug: f.intake.game.Slug, Account: &availability.AccountCriteria{Rank: resaleProduct().Rank}, Accept: true, ConsentVersion: availability.ConsentVersion})
	if err != nil {
		t.Fatal(err)
	}
	f.base.auth.clock.Add(60)
	before(now())
	reconcile("wider match only", 2)
	count, err := client.AvailabilityDelivery.Query().Where(availabilitydelivery.SubscriptionIDEQ(exact.ID)).Count(ctx)
	if err != nil || count != 1 {
		t.Fatal("exact match reopened without an email", count, err)
	}
	sender := &recordingSender{}
	for range 2 {
		for _, row := range deliveries {
			raw, marshalErr := json.Marshal(map[string]string{"delivery_id": row.ID})
			if marshalErr != nil {
				t.Fatal(marshalErr)
			}
			if err = alerts.EmailHandler(sender)(ctx, jobs.Job{Payload: raw}); err != nil {
				t.Fatal(err)
			}
		}
	}
	// The first delivery is stale by now; the second is sent once.
	if len(sender.messages) != 1 || sender.messages[0].To != f.base.buyer.User.Email {
		t.Fatal("consented alert must send exactly once", len(sender.messages))
	}
}

// An alert sends once each time an account comes into reach again, and a page
// that only gets read again sends nothing.
func TestAccountAlertsSendWhenAnAccountComesIntoReach(t *testing.T) {
	f := resaleDB(t, "consignment")
	ctx := t.Context()
	client := f.base.auth.client
	alerts, err := availability.New(client, f.base.auth.service, "http://localhost", func() time.Time { return time.Unix(f.base.auth.clock.Load(), 0) })
	if err != nil {
		t.Fatal(err)
	}
	product := resaleProduct()
	subscribed, err := alerts.Subscribe(ctx, f.base.buyer, availability.SubscribeInput{Slug: f.intake.game.Slug, Account: &availability.AccountCriteria{Region: product.Region, Rank: product.Rank, Currency: "USD", MaxAmount: 1234}, Accept: true, ConsentVersion: availability.ConsentVersion})
	if err != nil {
		t.Fatal(err)
	}
	reconcile := func(name string, want int) {
		t.Helper()
		f.base.auth.clock.Add(1)
		for range 2 {
			if err = alerts.Reconcile(ctx); err != nil {
				t.Fatal(name, err)
			}
		}
		count, countErr := client.AvailabilityDelivery.Query().Where(availabilitydelivery.SubscriptionIDEQ(subscribed.ID)).Count(ctx)
		if countErr != nil || count != want {
			t.Fatal(name, count, want, countErr)
		}
	}
	publish := func(value resale.Product) {
		t.Helper()
		f.base.auth.clock.Add(1)
		f.listing, err = f.resale.ChangeListing(ctx, f.base.admin, f.listing.ID, "publish", resale.ListingInput{Version: f.listing.Version, Product: value, PublicReviewed: true})
		if err != nil {
			t.Fatal(err)
		}
	}
	publish(product)
	if err = client.AccountListing.UpdateOneID(f.listing.ID).SetPublicAmountMinor(9999).Exec(ctx); err != nil {
		t.Fatal(err)
	}
	reconcile("too expensive", 0)
	publish(product)
	reconcile("price lowered into reach", 1)

	for _, state := range []string{"reserved", "published"} {
		if err = client.AccountListing.UpdateOneID(f.listing.ID).SetState(state).Exec(ctx); err != nil {
			t.Fatal(err)
		}
		if state == "reserved" {
			reconcile("reserved", 1)
		} else {
			reconcile("reservation ended", 2)
		}
	}

	if f.listing, err = f.resale.ChangeListing(ctx, f.base.admin, f.listing.ID, "withdraw", resale.ListingInput{Version: f.listing.Version}); err != nil {
		t.Fatal(err)
	}
	reconcile("withdrawn", 2)
	publish(product)
	reconcile("back on sale", 3)

	game, err := f.base.catalog.Mutate(ctx, f.base.admin, f.intake.game.ID, "pause", catalog.Change{Revision: f.intake.game.Revision})
	if err != nil {
		t.Fatal(err)
	}
	reconcile("game paused", 3)
	if _, err = f.base.catalog.Mutate(ctx, f.base.admin, f.intake.game.ID, "resume", catalog.Change{Revision: game.Revision}); err != nil {
		t.Fatal(err)
	}
	reconcile("game resumed", 4)

	wrong := product
	wrong.Rank, wrong.Region = "Other", "Elsewhere"
	publish(wrong)
	reconcile("wrong rank and region", 4)
	publish(product)
	reconcile("rank and region corrected", 5)
}

// Card #928: only an account that did not fit an alert before is news. The alert
// starts in the form production stores today: a marker without "v2:" and no
// remembered accounts.
func TestAccountAlertsIgnoreUnchangedPublishing(t *testing.T) {
	f := resaleDB(t, "consignment")
	ctx := t.Context()
	client := f.base.auth.client
	alerts, err := availability.New(client, f.base.auth.service, "http://localhost", func() time.Time { return time.Unix(f.base.auth.clock.Load(), 0) })
	if err != nil {
		t.Fatal(err)
	}
	check := func() {
		t.Helper()
		f.base.auth.clock.Add(1)
		for range 2 {
			if err = alerts.Reconcile(ctx); err != nil {
				t.Fatal(err)
			}
		}
	}
	product := playoraProduct()
	publish := func(row *resale.ListingView, region string) {
		t.Helper()
		f.base.auth.clock.Add(1)
		product.Region = region
		if *row, err = f.resale.ChangeListing(ctx, f.base.admin, row.ID, "publish", resale.ListingInput{Version: row.Version, Product: product, PublicReviewed: true}); err != nil {
			t.Fatal(err)
		}
	}
	region := product.Region
	first, second := f.playoraListing(t), f.playoraListing(t)
	publish(&second, "Elsewhere")
	publish(&first, region)
	subscribed, err := alerts.Subscribe(ctx, f.base.buyer, availability.SubscribeInput{Slug: f.intake.game.Slug, Account: &availability.AccountCriteria{Region: region, Rank: product.Rank, Currency: "USD", MaxAmount: 100000}, Accept: true, ConsentVersion: availability.ConsentVersion})
	if err != nil {
		t.Fatal(err)
	}
	expect := func(name string, want int) {
		t.Helper()
		check()
		count, countErr := client.AvailabilityDelivery.Query().Where(availabilitydelivery.SubscriptionIDEQ(subscribed.ID)).Count(ctx)
		if countErr != nil || count != want {
			t.Fatal(name, count, want, countErr)
		}
	}
	production := func() {
		t.Helper()
		target, readErr := client.AvailabilityTarget.Query().Only(ctx)
		if readErr != nil {
			t.Fatal(readErr)
		}
		marker, marked := strings.CutPrefix(target.StockMarker, "v2:")
		if !marked || marker == "" || !target.Available {
			t.Fatal("not a checked alert", target.StockMarker, target.Available)
		}
		if err = client.AvailabilityTarget.UpdateOne(target).SetStockMarker(marker).Exec(ctx); err != nil {
			t.Fatal(err)
		}
		if _, err = client.AvailabilityMatch.Delete().Exec(ctx); err != nil {
			t.Fatal(err)
		}
	}

	production()
	expect("first check after the release", 0)
	publish(&first, region)
	expect("published again unchanged", 0)
	cheaper, err := accountpricing.BuyerPrice("1000")
	if err != nil {
		t.Fatal(err)
	}
	product.Commission, product.AmountMinor = &cheaper, cheaper.TotalMinor
	publish(&first, region)
	expect("cheaper, but it fitted already", 0)

	publish(&second, region)
	publish(&first, region)
	expect("region corrected, the other one published again after it", 1)
	publish(&second, region)
	publish(&first, region)
	expect("both published again unchanged", 1)

	// Still on sale beside a reserved one: its return stays silent, as before.
	for _, state := range []string{"reserved", "published"} {
		if err = client.AccountListing.UpdateOneID(second.ID).SetState(state).Exec(ctx); err != nil {
			t.Fatal(err)
		}
		expect(state+" beside an account on sale", 1)
	}
	publish(&second, region)
	expect("returned silently, then published again", 1)

	// What the old rule had not checked yet is still sent, once.
	production()
	publish(&second, "Elsewhere")
	publish(&second, region)
	expect("published just before the release", 2)
	publish(&second, region)
	expect("no second email for it", 2)

	// Forgotten while the first one stays on sale, so its return is news.
	f.base.auth.clock.Add(1)
	if second, err = f.resale.ChangeListing(ctx, f.base.admin, second.ID, "withdraw", resale.ListingInput{Version: second.Version}); err != nil {
		t.Fatal(err)
	}
	expect("withdrawn beside an account on sale", 2)
	publish(&second, region)
	expect("back on sale beside it", 3)
}

func TestAccountReviewRequiresReceiptHandoffAndPreservesDisputedFeedback(t *testing.T) {
	f := resaleDB(t, "consignment")
	ctx := t.Context()
	config := f.intake.game.Configuration
	config.ReviewPolicy = &catalog.ReviewPolicy{Content: "Synthetic publication policy permits criticism and prohibits private credentials, spam and abuse.", Fields: []catalog.Field{}, Rules: []catalog.Rule{}}
	game, err := f.base.catalog.Mutate(ctx, f.base.admin, f.intake.game.ID, "save", catalog.Change{Revision: f.intake.game.Revision, Configuration: config})
	if err != nil {
		t.Fatal(err)
	}
	game, err = f.base.catalog.Mutate(ctx, f.base.admin, game.ID, "publish", catalog.Change{Revision: game.Revision})
	if err != nil {
		t.Fatal(err)
	}
	feedback := reviews.New(f.base.auth.client, f.base.auth.service, func() time.Time { return time.Unix(f.base.auth.clock.Load(), 0) })
	f.publish(t)
	d := f.reserve(t)
	input := reviews.Input{RequestKey: uuid.NewString(), PolicyReleaseID: game.CurrentRelease, Rating: 1, Body: "The synthetic transfer experience needs improvement.", Answers: catalog.Answers{}, AcceptPolicy: true}
	if _, err = feedback.Save(ctx, f.base.buyer, d.Order.ID, input); err == nil {
		t.Fatal("unpaid account review")
	}
	a := f.start(t, d)
	f.issue(t, a)
	f.reconcile(t, f.evidence(t, a, "940", "finished", "12.34000001"))
	if _, err = feedback.Save(ctx, f.base.buyer, d.Order.ID, input); err == nil {
		t.Fatal("undelivered account review")
	}
	bundle, err := f.resale.SubmitDeliverySecret(ctx, f.base.admin, d.Order.ID, resale.SecretInput{RequestKey: uuid.NewString(), Value: []byte("synthetic buyer handoff"), ExpiresAt: time.Unix(f.base.auth.clock.Load(), 0).Add(72 * time.Hour)})
	if err != nil {
		t.Fatal(err)
	}
	delivery, err := f.resale.Delivery(ctx, f.base.admin, d.Order.ID, true)
	if err != nil {
		t.Fatal(err)
	}
	delivery, err = f.resale.ChangeDelivery(ctx, f.base.admin, d.Order.ID, "deliver", true, resale.DeliveryChange{Version: delivery.Version, SecretVersion: bundle.Version, Accept: true, Instructions: "Complete the synthetic ownership checklist."})
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.resale.ChangeDelivery(ctx, f.base.buyer, d.Order.ID, "acknowledge", false, resale.DeliveryChange{Version: delivery.Version, Accept: true, Instructions: "I received and tested the synthetic account."}); err != nil {
		t.Fatal(err)
	}
	if _, err = feedback.Save(ctx, f.base.other, d.Order.ID, input); err == nil {
		t.Fatal("seller reviewed buyer purchase")
	}
	v, err := feedback.Save(ctx, f.base.buyer, d.Order.ID, input)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = feedback.Moderate(ctx, f.base.admin, v.Review.ID, "publish", reviews.Action{Version: v.Review.Version, PolicyChecked: true, Note: "Low rating permitted; reviewed for private information."}); err != nil {
		t.Fatal(err)
	}
	if _, err = f.store.OpenCase(ctx, f.base.buyer, d.Order.ID, false, payments.CaseInput{RequestKey: uuid.NewString(), Kind: "dispute", Note: "Synthetic ownership issue for review."}); err != nil {
		t.Fatal(err)
	}
	feed, err := feedback.Public(ctx, game.Slug, "account_sale", "", "", "")
	if err != nil || feed.Items[0].PurchaseKind != "account" || feed.Items[0].PurchaseName != "" {
		t.Fatal("account sale must not name its listing", err)
	}
	if feed.Count != 1 || feed.RatingSum != 1 || feed.Items[0].PurchaseStatus != "dispute_in_progress" {
		t.Fatal("dispute erased or mislabeled low review", err)
	}
}

func TestReviewRejectsStatusWithoutReceipt(t *testing.T) {
	f := reviewDB(t)
	ctx := t.Context()
	d := f.create(t, "package")
	if _, err := f.auth.client.Order.UpdateOneID(d.Order.ID).SetState(order.StateCompleted).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err := f.auth.client.OrderContract.UpdateOneID(d.Contract.ID).SetPaymentState(ordercontract.PaymentStateSettled).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err := f.reviews.Save(ctx, f.buyer, d.Order.ID, f.feedback()); err == nil {
		t.Fatal("status alone granted verified review")
	}
}

func TestPublishedReviewLabelsConfirmedRefundWithoutErasingRating(t *testing.T) {
	f := reviewDB(t)
	ctx := t.Context()
	d := f.completed(t)
	v, err := f.reviews.Save(ctx, f.buyer, d.Order.ID, f.feedback())
	if err != nil {
		t.Fatal(err)
	}
	f.publish(t, v)
	now := time.Unix(f.auth.clock.Load(), 0)
	// Isolated immutable outgoing evidence; live writes are qualified by the R06/R07 provider-flow suites.
	if _, err = f.auth.client.MoneyTransfer.Create().SetKind("refund").SetRequestHash(f.auth.service.RequestDigest("fixture", []byte(d.Order.ID))).SetCaseID(uuid.NewString()).SetReceiptID(uuid.NewString()).SetOrderID(d.Order.ID).SetUserID(f.buyer.User.ID).SetAccount("fixture").SetCurrency("usdt").SetNetwork("tron").SetAmount("1").SetTerms("Synthetic verified refund evidence.").SetRecipient(map[string]any{}).SetState("confirmed").SetCreatedAt(now).SetUpdatedAt(now).Save(ctx); err != nil {
		t.Fatal(err)
	}
	feed, err := f.reviews.Public(ctx, f.game.Slug, "", "", "", "")
	if err != nil || feed.Count != 1 || feed.RatingSum != 1 || feed.Items[0].PurchaseStatus != "refund_recorded" {
		t.Fatal("refund feedback projection", err)
	}
}
