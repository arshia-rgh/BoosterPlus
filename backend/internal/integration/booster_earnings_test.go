//go:build integration

package integration

import (
	"bytes"
	"encoding/json"
	"errors"
	"slices"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/fulfillment"
	workapi "github.com/arshia-rgh/BoosterPlus/backend/internal/fulfillment"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/operations"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
)

func boosterCash(t *testing.T, f *fulfillmentFixture, userID string) int64 {
	t.Helper()
	var amount int64
	if err := f.auth.db.QueryRowContext(t.Context(), "SELECT COALESCE((SELECT available_minor FROM wallets WHERE user_id=?),0)", userID).Scan(&amount); err != nil {
		t.Fatal(err)
	}
	return amount
}

func assertPendingEarningsOverview(t *testing.T, f *fulfillmentFixture, expected int) {
	t.Helper()
	queue, err := f.work.EarningsList(t.Context(), f.admin, true, "unreleased", "", "", "")
	if err != nil || len(queue.Earnings) != expected || queue.Next != "" {
		t.Fatal("linked finance queue disagrees with accepted unreleased earnings", queue, expected, err)
	}
	for _, pay := range queue.Earnings {
		if pay.AcceptedAgreement == nil || pay.Released != nil {
			t.Fatal("linked finance queue included an unaccepted or released obligation", pay)
		}
	}
	view, err := operations.New(f.auth.client, f.auth.service, nil).Overview(t.Context(), f.admin)
	if err != nil {
		t.Fatal(err)
	}
	for _, card := range view.Cards {
		if card.Key == "booster_earnings_pending" {
			if card.Count != expected || card.Href != "/admin/finance?view=booster-earnings&state=unreleased" {
				t.Fatal("overview lost accepted unreleased earnings", card, expected)
			}
			return
		}
	}
	t.Fatal("overview omitted agreed booster earnings")
}

func assertOwnEarningsFilters(t *testing.T, f *fulfillmentFixture, proposed, unreleased, released int) {
	t.Helper()
	// Card #570's agreement states reach boosters too; a released share stays accepted.
	for state, want := range map[string]int{
		"proposed": proposed, "unreleased": unreleased, "released": released,
		"accepted": unreleased + released, "declined": 0, "cancelled": 0,
	} {
		own, err := f.work.EarningsList(t.Context(), f.booster, false, state, "", "", "")
		if err != nil || len(own.Earnings) != want {
			t.Fatal("booster status filter disagrees", state, want, own, err)
		}
		other, err := f.work.EarningsList(t.Context(), f.second, false, state, "", "", "")
		if err != nil || len(other.Earnings) != 0 {
			t.Fatal("booster status filter crossed to another booster", state, other, err)
		}
	}
	if _, err := f.work.EarningsList(t.Context(), f.booster, false, "settled", "", "", ""); !errors.Is(err, workapi.ErrInvalid) {
		t.Fatal("unknown booster status filter accepted", err)
	}
}

func completedPayWork(t *testing.T, f *fulfillmentFixture) workapi.View {
	t.Helper()
	v := f.handoff(t, f.assign(t, f.paid(t, "solo")))
	if _, err := f.work.SubmitSecret(t.Context(), f.buyer, v.OrderID, workapi.SecretInput{WorkVersion: v.Version, RequestKey: uuid.NewString(), ExpiresAt: time.Unix(f.auth.clock.Load(), 0).Add(time.Hour), Value: []byte("synthetic completion access")}); err != nil {
		t.Fatal(err)
	}
	var err error
	for _, action := range []string{"start", "submit_completion", "approve_completion"} {
		actor, audience := f.booster, "booster"
		if action == "approve_completion" {
			actor, audience = f.admin, "admin"
		}
		v, err = f.work.Transition(t.Context(), actor, v.OrderID, audience, action, updateWork(v))
		if err != nil {
			t.Fatalf("%s: %v", action, err)
		}
	}
	return v
}

func TestBoosterEarningsAcceptanceCompletionAndSingleRelease(t *testing.T) {
	f := fulfillmentDB(t)
	ctx := t.Context()
	detail := f.paid(t, "solo")
	input := workapi.Assignment{OrderVersion: detail.Order.Version, AssignedID: f.booster.User.ID, Reason: "Assign prospective paid work", PayNetMinor: "1000", PayTerms: "Complete the reviewed synthetic assignment for USD 10.00 net.", PayRequestKey: uuid.NewString()}
	missing := input
	missing.PayNetMinor = ""
	if _, err := f.work.Assign(ctx, f.admin, detail.Order.ID, missing); !slices.Contains(issuePaths(err), "pay_net_minor") {
		t.Fatal("new work accepted without net agreement", err)
	}
	v, err := f.work.Assign(ctx, f.admin, detail.Order.ID, input)
	if err != nil {
		t.Fatal(err)
	}
	assertPendingEarningsOverview(t, f, 0)
	assertOwnEarningsFilters(t, f, 1, 0, 0)
	readiness, err := f.work.Readiness(ctx, f.booster, v.OrderID, "booster")
	if err != nil || readiness.Ready || readiness.Requirement != "pay_agreement" {
		t.Fatal("pay acceptance did not gate work", readiness, err)
	}
	pay, err := f.work.Earnings(ctx, f.booster, v.EarningsID, false)
	if err != nil {
		t.Fatal(err)
	}
	decision := workapi.PayDecision{Version: pay.Version, AgreementID: pay.Agreement.ID}
	if _, err = f.work.AcceptPay(ctx, f.second, pay.ID, decision, true); !errors.Is(err, identity.ErrForbidden) {
		t.Fatal("foreign booster accepted pay", err)
	}
	if _, err = f.work.AcceptPay(ctx, f.booster, pay.ID, decision, true); err != nil {
		t.Fatal(err)
	}
	if _, err = f.work.AcceptPay(ctx, f.booster, pay.ID, decision, true); err != nil {
		t.Fatal("acceptance retry", err)
	}
	assertPendingEarningsOverview(t, f, 1)
	assertOwnEarningsFilters(t, f, 0, 1, 0)
	pay, err = f.work.Earnings(ctx, f.admin, pay.ID, true)
	if err != nil || pay.ReleaseEligible || boosterCash(t, f, f.booster.User.ID) != 0 {
		t.Fatal("acceptance created earnings cash", err)
	}
	if _, err = f.work.ReleasePay(ctx, f.admin, pay.ID, workapi.PayDecision{Version: pay.Version, AgreementID: pay.Agreement.ID, Reason: "Must not release unfinished work"}); !errors.Is(err, workapi.ErrConflict) {
		t.Fatal("unfinished release", err)
	}
	v, err = f.work.Get(ctx, f.admin, v.OrderID, "admin")
	if err != nil {
		t.Fatal(err)
	}
	v = f.handoff(t, v)
	if _, err = f.work.SubmitSecret(ctx, f.buyer, v.OrderID, workapi.SecretInput{WorkVersion: v.Version, RequestKey: uuid.NewString(), ExpiresAt: time.Unix(f.auth.clock.Load(), 0).Add(time.Hour), Value: []byte("synthetic new pay credential")}); err != nil {
		t.Fatal(err)
	}
	for _, action := range []string{"start", "submit_completion", "approve_completion"} {
		actor, audience := f.booster, "booster"
		if action == "approve_completion" {
			actor, audience = f.admin, "admin"
		}
		v, err = f.work.Transition(ctx, actor, v.OrderID, audience, action, updateWork(v))
		if err != nil {
			t.Fatal(action, err)
		}
	}
	pay, err = f.work.Earnings(ctx, f.admin, pay.ID, true)
	if err != nil || !pay.WorkApproved || !pay.ReleaseEligible || boosterCash(t, f, f.booster.User.ID) != 0 {
		t.Fatal("completion did not remain separate from money", pay, err)
	}
	inputRelease := workapi.PayDecision{Version: pay.Version, AgreementID: pay.Agreement.ID, Reason: "Internal release review marker private-evidence-222"}
	var wg sync.WaitGroup
	for range 2 {
		wg.Go(func() {
			if _, e := f.work.ReleasePay(ctx, f.admin, pay.ID, inputRelease); e != nil {
				t.Error(e)
			}
		})
	}
	wg.Wait()
	var entries int
	if err = f.auth.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM wallet_entries WHERE kind='booster_earnings' AND reference_id=?", pay.ID).Scan(&entries); err != nil || entries != 1 || boosterCash(t, f, f.booster.User.ID) != 1000 {
		t.Fatal("release was not once-only", entries, err)
	}
	assertPendingEarningsOverview(t, f, 0)
	assertOwnEarningsFilters(t, f, 0, 0, 1)
	visible, err := f.work.Earnings(ctx, f.booster, pay.ID, false)
	if err != nil {
		t.Fatal(err)
	}
	raw, err := json.Marshal(visible)
	if err != nil {
		t.Fatal(err)
	}
	for _, forbidden := range []string{f.buyer.User.ID, f.buyer.User.Email, f.second.User.ID, "private-evidence-222", `"checkout_price"`, `"buyer_id"`, "refunds_digest"} {
		if bytes.Contains(raw, []byte(forbidden)) {
			t.Fatal("private payment material exposed to booster", forbidden)
		}
	}
	walletStore := payments.New(f.auth.client, f.auth.service, nil, "", false, func() time.Time { return time.Unix(f.auth.clock.Load(), 0) })
	wallet, err := walletStore.BoosterWallet(ctx, f.booster)
	if err != nil || len(wallet.Entries) != 1 || wallet.Entries[0].Kind != "booster_earnings" {
		t.Fatal("released earnings absent from own wallet", wallet, err)
	}
	source := wallet.Entries[0].Source
	wantTitle := f.game.Configuration.Name + " · Boost earnings · " + f.game.Configuration.Services[0].Name + " · Order " + v.OrderID[:8]
	if source.Title != wantTitle || source.Href != "/booster/earnings/"+pay.ID {
		t.Fatal("own wallet lost original work service and reference", source, wantTitle)
	}
	raw, err = json.Marshal(wallet.Entries[0])
	if err != nil {
		t.Fatal(err)
	}
	for _, forbidden := range []string{f.buyer.User.ID, f.buyer.User.Email, f.second.User.ID, f.game.Configuration.Packages[0].Name, "private-evidence-222", "synthetic new pay credential", `"checkout_price"`, `"buyer_id"`, `"actor_id"`, `"reason"`} {
		if bytes.Contains(raw, []byte(forbidden)) {
			t.Fatal("wallet source disclosed another party or private work data", forbidden)
		}
	}
	t.Logf("WALLET222_SOURCE_TITLE kind=booster_earnings title=%q href=%q", source.Title, source.Href)
}

func TestBoosterEarningsDeclinedFilterStaysPrivate(t *testing.T) {
	f := fulfillmentDB(t)
	ctx := t.Context()
	// f.assign also accepts the pay; a decline needs the offer still open.
	detail := f.paid(t, "solo")
	v, err := f.work.Assign(ctx, f.admin, detail.Order.ID, workapi.Assignment{OrderVersion: detail.Order.Version, AssignedID: f.booster.User.ID, Reason: "Assign prospective paid work", PayNetMinor: "1000", PayTerms: "Complete the reviewed synthetic assignment for USD 10.00 net.", PayRequestKey: uuid.NewString()})
	if err != nil {
		t.Fatal(err)
	}
	pay, err := f.work.Earnings(ctx, f.booster, v.EarningsID, false)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.work.AcceptPay(ctx, f.booster, pay.ID, workapi.PayDecision{Version: pay.Version, AgreementID: pay.Agreement.ID, Reason: "Synthetic pay refusal reason"}, false); err != nil {
		t.Fatal(err)
	}
	for _, check := range []struct {
		who   *identity.Principal
		admin bool
		want  int
	}{{f.booster, false, 1}, {f.second, false, 0}, {f.admin, true, 1}} {
		page, e := f.work.EarningsList(ctx, check.who, check.admin, "declined", "", "", "")
		if e != nil || len(page.Earnings) != check.want {
			t.Fatal("declined filter", check.who.User.ID, check.want, len(page.Earnings), e)
		}
	}
}

func TestBoosterEarningsReassignmentRequiresAgreedShare(t *testing.T) {
	f := fulfillmentDB(t)
	ctx := t.Context()
	v := f.assign(t, f.paid(t, "solo"))
	oldID := v.EarningsID
	v, err := f.work.Assign(ctx, f.admin, v.OrderID, workapi.Assignment{Version: v.Version, OrderVersion: v.OrderVersion, AssignedID: f.second.User.ID, Reason: "Change prospective assigned worker", PayNetMinor: "700", PayTerms: "Complete the remaining reviewed scope for USD 7.00 net.", PayRequestKey: uuid.NewString()})
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.work.Get(ctx, f.booster, v.OrderID, "booster"); !errors.Is(err, identity.ErrForbidden) {
		t.Fatal("old worker retained work access", err)
	}
	old, err := f.work.Earnings(ctx, f.booster, oldID, false)
	if err != nil || !old.SettlementRequired || old.Agreement.NetMinor != "1000" || old.Current {
		t.Fatal("old agreement overwritten on reassignment", old, err)
	}
	proposal := workapi.PayProposal{Version: old.Version, RequestKey: uuid.NewString(), NetMinor: "400", Terms: "The verified former share is complete; the mutually agreed net for that share is USD 4.00.", Reason: "Review the separately agreed completed share.", Evidence: "Private staff evidence for completed former share."}
	revised, err := f.work.ProposePay(ctx, f.admin, old.ID, proposal)
	if err != nil {
		t.Fatal(err)
	}
	if revised.AcceptedAgreement == nil || revised.AcceptedAgreement.NetMinor != "1000" || len(revised.Agreements) != 2 {
		t.Fatal("proposed amendment hid the accepted commitment", revised)
	}
	assertPendingEarningsOverview(t, f, 1)
	history, err := f.work.PayAgreements(ctx, f.booster, old.ID, false, 0)
	if err != nil || len(history.Agreements) != 2 || history.Agreements[1].NetMinor != "1000" || history.Agreements[1].Terms != old.Agreement.Terms {
		t.Fatal("own immutable pay history", history, err)
	}
	if _, err = f.work.PayAgreements(ctx, f.second, old.ID, false, 0); !errors.Is(err, identity.ErrForbidden) {
		t.Fatal("another booster read private pay history", err)
	}
	if _, err = f.work.ProposePay(ctx, f.admin, old.ID, proposal); err != nil {
		t.Fatal("proposal retry", err)
	}
	decline := workapi.PayDecision{Version: revised.Version, AgreementID: revised.Agreement.ID}
	restored, err := f.work.AcceptPay(ctx, f.booster, old.ID, decline, false)
	if err != nil || restored.Agreement.ID != old.Agreement.ID || restored.Agreement.NetMinor != "1000" {
		t.Fatal("decline changed the former accepted obligation", restored, err)
	}
	if _, err = f.work.AcceptPay(ctx, f.booster, old.ID, decline, false); err != nil {
		t.Fatal("amendment decline retry", err)
	}
	proposal.Version, proposal.RequestKey = restored.Version, uuid.NewString()
	revised, err = f.work.ProposePay(ctx, f.admin, old.ID, proposal)
	if err != nil {
		t.Fatal("new reviewed amendment", err)
	}
	if _, err = f.work.ReleasePay(ctx, f.admin, old.ID, workapi.PayDecision{Version: revised.Version, AgreementID: revised.Agreement.ID, Reason: "Must not pay an unaccepted revised amount"}); !errors.Is(err, workapi.ErrConflict) {
		t.Fatal("unaccepted revised share released", err)
	}
	accepted, err := f.work.AcceptPay(ctx, f.booster, old.ID, workapi.PayDecision{Version: revised.Version, AgreementID: revised.Agreement.ID}, true)
	if err != nil || accepted.SettlementRequired || accepted.WorkApproved {
		t.Fatal("share acceptance", accepted, err)
	}
	verified, err := f.work.VerifyPayWork(ctx, f.admin, old.ID, workapi.PayDecision{Version: accepted.Version, AgreementID: accepted.Agreement.ID, Reason: "Verified completion of the agreed former share", Evidence: "Recorded isolated staff proof for this agreed share."})
	if err != nil || !verified.ReleaseEligible {
		t.Fatal("former share verification", verified, err)
	}
	if _, err = f.work.ReleasePay(ctx, f.admin, old.ID, workapi.PayDecision{Version: verified.Version, AgreementID: verified.Agreement.ID, Reason: "Release the reviewed agreed former share"}); err != nil {
		t.Fatal(err)
	}
	if boosterCash(t, f, f.booster.User.ID) != 400 || boosterCash(t, f, f.second.User.ID) != 0 {
		t.Fatal("shares inferred from current assignee")
	}
	assertPendingEarningsOverview(t, f, 0)
	var original int64
	if err = f.auth.db.QueryRowContext(ctx, "SELECT net_minor FROM booster_pay_agreements WHERE id=?", old.Agreement.ID).Scan(&original); err != nil || original != 1000 {
		t.Fatal("accepted historical net changed", original, err)
	}
	incoming, err := f.work.Earnings(ctx, f.second, v.EarningsID, false)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.work.AcceptPay(ctx, f.second, incoming.ID, workapi.PayDecision{Version: incoming.Version, AgreementID: incoming.Agreement.ID}, true); err != nil {
		t.Fatal(err)
	}
	shares, err := f.work.EarningsList(ctx, f.admin, true, "", "", v.OrderID, "")
	if err != nil || len(shares.Earnings) != 2 || shares.Totals == nil || shares.Totals.Assignments != 2 || shares.Totals.AgreedMinor != "1100" || shares.Totals.ReleasedMinor != "400" || shares.Totals.PendingMinor != "700" {
		t.Fatal("whole-order accepted shares were not reviewable", shares, err)
	}
	filtered, err := f.work.EarningsList(ctx, f.admin, true, "", f.booster.User.ID, v.OrderID, "")
	if err != nil || len(filtered.Earnings) != 1 || filtered.Totals == nil || filtered.Totals.AgreedMinor != "1100" {
		t.Fatal("person filter hid the whole-order commitment", filtered, err)
	}
	if _, err = f.work.EarningsList(ctx, f.booster, false, "", "", v.OrderID, ""); err == nil {
		t.Fatal("booster read another person's share through order totals")
	}
	// Card #570: agreement-state filters; a released share stays accepted.
	for state, want := range map[string]int{"accepted": 2, "declined": 0, "cancelled": 0} {
		page, e := f.work.EarningsList(ctx, f.admin, true, state, "", v.OrderID, "")
		if e != nil || len(page.Earnings) != want {
			t.Fatal("agreement state filter", state, len(page.Earnings), e)
		}
	}
	if _, err = f.work.EarningsList(ctx, f.admin, true, "superseded", "", v.OrderID, ""); err == nil {
		t.Fatal("unknown earnings state accepted")
	}
}

func TestBoosterEarningsRefundReviewAndNoAutomaticClawback(t *testing.T) {
	f := fulfillmentDB(t)
	ctx := t.Context()
	v := completedPayWork(t, f)
	// This fixture supplies an independently confirmed refund record to exercise
	// the earnings hold; the buyer refund posting is qualified by wallet tests.
	refund := func() {
		t.Helper()
		now := time.Unix(f.auth.clock.Load(), 0)
		if _, err := f.auth.client.MoneyTransfer.Create().SetKind("refund").SetRequestHash(uuid.NewString()).SetOrderID(v.OrderID).SetReceiptID("").SetCaseID("").SetUserID(f.buyer.User.ID).SetAccount("wallet").SetCurrency("USD").SetNetwork("wallet").SetAmount("1.00").SetTerms("Synthetic separately confirmed buyer refund").SetRecipient(map[string]any{}).SetState("confirmed").SetCreatedAt(now).SetUpdatedAt(now).Save(ctx); err != nil {
			t.Fatal(err)
		}
	}
	refund()
	pay, err := f.work.Earnings(ctx, f.admin, v.EarningsID, true)
	if err != nil || !pay.SettlementRequired || pay.ReleaseEligible {
		t.Fatal("refund did not hold unreleased earnings", pay, err)
	}
	if _, err = f.work.ReleasePay(ctx, f.admin, pay.ID, workapi.PayDecision{Version: pay.Version, AgreementID: pay.Agreement.ID, Reason: "Must wait for separate financial review"}); !errors.Is(err, workapi.ErrConflict) {
		t.Fatal("refund review bypass", err)
	}
	decision := workapi.PayDecision{Version: pay.Version, AgreementID: pay.Agreement.ID, RefundsDigest: pay.RefundsDigest, Reason: "Preserve the worker's separately accepted net", Evidence: "Staff verified that PLAYORA bears the reviewed refund."}
	refund()
	if _, err = f.work.SettlePay(ctx, f.admin, pay.ID, decision); !errors.Is(err, workapi.ErrConflict) {
		t.Fatal("stale financial evidence accepted", err)
	}
	pay, err = f.work.Earnings(ctx, f.admin, pay.ID, true)
	if err != nil {
		t.Fatal(err)
	}
	decision.RefundsDigest = pay.RefundsDigest
	settled, err := f.work.SettlePay(ctx, f.admin, pay.ID, decision)
	if err != nil || !settled.ReleaseEligible {
		t.Fatal("reviewed preserve-net decision", settled, err)
	}
	if _, err = f.work.ReleasePay(ctx, f.admin, pay.ID, workapi.PayDecision{Version: settled.Version, AgreementID: settled.Agreement.ID, Reason: "Release accepted net after independent review"}); err != nil {
		t.Fatal(err)
	}
	refund()
	if _, err = f.work.Earnings(ctx, f.admin, pay.ID, true); err != nil || boosterCash(t, f, f.booster.User.ID) != 1000 {
		t.Fatal("later refund changed released cash", err)
	}
}

func TestBoosterEarningsLegacyWorkDoesNotCreatePay(t *testing.T) {
	f := fulfillmentDB(t)
	ctx := t.Context()
	detail := f.paid(t, "solo")
	now := time.Unix(f.auth.clock.Load(), 0)
	// Model a row that existed when migration60 seeded the legacy marker.
	if _, err := f.auth.client.Fulfillment.Create().SetOrderID(detail.Order.ID).SetAssignedID(f.booster.User.ID).SetMode(fulfillment.ModeAccount).SetCurrentNote("Pre-existing synthetic assignment").SetAnswers(map[string]any{}).SetCreatedAt(now).SetUpdatedAt(now).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err := f.auth.db.ExecContext(ctx, "INSERT INTO booster_legacy_assignments(order_id) VALUES (?)", detail.Order.ID); err != nil {
		t.Fatal(err)
	}
	v, err := f.work.Get(ctx, f.admin, detail.Order.ID, "admin")
	if err != nil || !v.LegacyPay || v.EarningsID != "" {
		t.Fatal("legacy marker", v, err)
	}
	if boosterCash(t, f, f.booster.User.ID) != 0 {
		t.Fatal("historical earnings were invented")
	}
	v, err = f.work.Assign(ctx, f.admin, v.OrderID, workapi.Assignment{Version: v.Version, OrderVersion: v.OrderVersion, AssignedID: f.second.User.ID, Reason: "New future work on an older order", PayNetMinor: "500", PayTerms: "Only the new prospective work is agreed for USD 5.00 net.", PayRequestKey: uuid.NewString()})
	if err != nil || v.LegacyPay || v.EarningsID == "" {
		t.Fatal("new agreement did not override legacy marker", v, err)
	}
	ready, err := f.work.Readiness(ctx, f.second, v.OrderID, "booster")
	if err != nil || ready.Requirement != "pay_agreement" || ready.Ready {
		t.Fatal("legacy marker bypassed new consent", ready, err)
	}
}
