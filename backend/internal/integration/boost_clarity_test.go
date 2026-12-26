//go:build integration

package integration

import (
	"bytes"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"
	"time"

	"entgo.io/ent/dialect/sql"
	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/authaudit"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/conversationform"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/notification"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/ordercontract"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/orderevent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/conversations"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fulfillment"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/httpapi"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/notifications"
)

const clarityPayTerms = "Complete the agreed synthetic prospective assignment for the displayed net USD amount."

// claritySecretAlias is a marker that must never reach a customer response.
const claritySecretAlias = "Private admin name"

func (f *fulfillmentFixture) offer(t *testing.T, detail fulfillmentOrder) fulfillment.View {
	t.Helper()
	value, err := f.work.Assign(t.Context(), f.admin, detail.id, fulfillment.Assignment{OrderVersion: detail.version, AssignedID: f.booster.User.ID, Reason: "Assign reviewed work", PayNetMinor: "1000", PayTerms: clarityPayTerms, PayRequestKey: uuid.NewString()})
	if err != nil {
		t.Fatal(err)
	}
	return value
}

type fulfillmentOrder struct {
	id      string
	version int
}

func (f *fulfillmentFixture) paidOrder(t *testing.T, mode string) fulfillmentOrder {
	t.Helper()
	detail := f.paid(t, mode)
	return fulfillmentOrder{detail.Order.ID, detail.Order.Version}
}

func requirements(blockers []fulfillment.StartBlocker) []string {
	result := []string{}
	for _, blocker := range blockers {
		result = append(result, blocker.Requirement)
	}
	return result
}

func requireBlocked(t *testing.T, err error, requirement string) {
	t.Helper()
	var blocked *fulfillment.Blocked
	if !errors.As(err, &blocked) || blocked.Requirement != requirement || !errors.Is(err, fulfillment.ErrConflict) {
		t.Fatalf("want blocked by %s, got %v", requirement, err)
	}
}

func (f *fulfillmentFixture) gameAccessForm(t *testing.T, store *conversations.Store, threadID string) conversations.FormView {
	t.Helper()
	in := chatRequest(f.orderFixture)
	in.Purpose = "game_access"
	form, err := store.CreateForm(t.Context(), f.admin, threadID, in)
	if err != nil {
		t.Fatal(err)
	}
	return form
}

func TestClarityAssignOpensSharedChatAndNeverUnpausesIt(t *testing.T) {
	f := fulfillmentDB(t)
	ctx := t.Context()
	store := chatForms(t, f.orderFixture)
	v := f.assign(t, f.paid(t, "solo"))
	if v.CoordinationID == "" || !v.CoordinationShared {
		t.Fatal("assignment did not open the shared chat", v.CoordinationID)
	}
	thread, err := store.Get(ctx, f.booster, v.CoordinationID, false)
	if err != nil || strings.Contains(strings.ToLower(thread.Subject), "coordination") {
		t.Fatal("assigned booster cannot read the shared chat, or its subject is unclear", thread.Subject, err)
	}
	reused, err := store.OpenCoordination(ctx, f.admin, v.OrderID, v.Version)
	if err != nil || reused.ID != thread.ID {
		t.Fatal("manual enable did not reuse the shared chat", err)
	}
	// Creating the chat adds no notice of its own beyond the assignment's.
	count, err := f.auth.client.Notification.Query().Where(notification.ResourceIDEQ(thread.ID)).Count(ctx)
	if err != nil || count != 0 {
		t.Fatal("automatic chat sent its own notices", count, err)
	}
	staffThread, err := store.Get(ctx, f.admin, thread.ID, true)
	if err != nil {
		t.Fatal(err)
	}
	paused := false
	if _, err = store.Change(ctx, f.admin, thread.ID, "sharing", conversations.Change{Version: staffThread.Version, BoosterShared: &paused}); err != nil {
		t.Fatal(err)
	}
	v, err = f.work.Get(ctx, f.admin, v.OrderID, "admin")
	if err != nil {
		t.Fatal(err)
	}
	v, err = f.work.Assign(ctx, f.admin, v.OrderID, fulfillment.Assignment{Version: v.Version, OrderVersion: v.OrderVersion, AssignedID: f.second.User.ID, Reason: "Synthetic reassignment", PayNetMinor: "1000", PayTerms: clarityPayTerms, PayRequestKey: uuid.NewString()})
	if err != nil {
		t.Fatal(err)
	}
	if v.CoordinationID != thread.ID || v.CoordinationShared {
		t.Fatal("reassignment replaced or unpaused the chat", v.CoordinationShared)
	}
	created, err := f.auth.client.AuthAudit.Query().Where(authaudit.ActionEQ("fulfillment_sharing_created"), authaudit.TargetIDEQ(v.OrderID)).Count(ctx)
	if err != nil || created != 1 {
		t.Fatal("automatic chat audit", created, err)
	}
}

func TestClarityMessagesReportSidesWithoutStaffIdentity(t *testing.T) {
	f := fulfillmentDB(t)
	ctx := t.Context()
	store := chatForms(t, f.orderFixture)
	if _, err := f.auth.client.User.UpdateOneID(f.admin.User.ID).SetStaffAlias(claritySecretAlias).Save(ctx); err != nil {
		t.Fatal(err)
	}
	v := f.assign(t, f.paid(t, "solo"))
	send := func(p *identity.Principal, admin bool, body string) {
		if _, err := store.Send(ctx, p, v.CoordinationID, admin, conversations.SendInput{RequestKey: uuid.NewString(), Body: body, Visibility: "public"}); err != nil {
			t.Fatal(err)
		}
	}
	send(f.buyer, false, "From the customer")
	send(f.booster, false, "From the booster")
	send(f.admin, true, "From support")
	for _, viewer := range []struct {
		name  string
		p     *identity.Principal
		admin bool
		own   string
	}{{"customer", f.buyer, false, "customer"}, {"booster", f.booster, false, "booster"}, {"admin", f.admin, true, "support"}} {
		page, err := store.History(ctx, viewer.p, v.CoordinationID, viewer.admin, 0)
		if err != nil || len(page.Messages) != 3 {
			t.Fatal(viewer.name, err)
		}
		for _, message := range page.Messages {
			if message.Mine != (message.SenderKind == viewer.own) {
				t.Errorf("%s: %s on the wrong side: %+v", viewer.name, message.SenderKind, message)
			}
			if viewer.admin != (message.SenderID != "") {
				t.Errorf("%s: sender identity exposure wrong", viewer.name)
			}
			if !viewer.admin && message.SenderLabel == claritySecretAlias {
				t.Errorf("%s learned the administrator's name", viewer.name)
			}
		}
	}
}

func TestClaritySignInFormsBindTheBoosterAndExplainAbsence(t *testing.T) {
	f := fulfillmentDB(t)
	f.auth.alerts.seeded = []string{"case"}
	ctx := t.Context()
	store := chatForms(t, f.orderFixture)
	purposes := func(options conversations.FormOptions) (keys []string) {
		for _, purpose := range options.Purposes {
			keys = append(keys, purpose.Key)
		}
		return keys
	}
	reason := func(threadID, want string) {
		t.Helper()
		options, err := store.FormOptions(ctx, f.admin, threadID)
		if err != nil || slices.Contains(purposes(options), "game_access") || len(options.Unavailable) != 1 || options.Unavailable[0].Reason != want || options.Unavailable[0].Message == "" {
			t.Fatalf("want %s, got %+v, %v", want, options, err)
		}
	}
	unassigned := f.paidOrder(t, "solo")
	support, err := store.Create(ctx, f.admin, true, conversations.CreateInput{RequestKey: uuid.NewString(), Kind: "order", OrderID: unassigned.id, Subject: "Order help"})
	if err != nil {
		t.Fatal(err)
	}
	reason(support.ID, "no_booster")
	in := chatRequest(f.orderFixture)
	in.Purpose = "game_access"
	_, err = store.CreateForm(ctx, f.admin, support.ID, in)
	var refused *conversations.Invalid
	if !errors.As(err, &refused) {
		t.Fatal("sign-in form accepted where it could never count", err)
	}
	// The fixture variant has limited capacity; these orders only need to exist.
	release := func() {
		t.Helper()
		if _, e := f.auth.client.OrderContract.Update().SetCapacityHeld(false).Save(ctx); e != nil {
			t.Fatal(e)
		}
	}
	release()
	together := f.assign(t, f.paid(t, "duo"))
	reason(together.CoordinationID, "play_together")
	release()
	v := f.assign(t, f.paid(t, "solo"))
	private, err := store.Create(ctx, f.admin, true, conversations.CreateInput{RequestKey: uuid.NewString(), Kind: "order", OrderID: v.OrderID, Subject: "Order help"})
	if err != nil {
		t.Fatal(err)
	}
	reason(private.ID, "use_shared_chat")
	options, err := store.FormOptions(ctx, f.admin, v.CoordinationID)
	if err != nil {
		t.Fatal(err)
	}
	access := slices.IndexFunc(options.Purposes, func(p conversations.FormPurposeOption) bool { return p.Key == "game_access" })
	if access < 0 || !options.Purposes[access].BoosterBound || options.Purposes[access].MaxHours != 24 || options.Purposes[access].DefaultHours != 24 || options.Purposes[0].DefaultHours != 72 {
		t.Fatalf("sign-in option: %+v", options.Purposes)
	}
	// The share box is gone: asking for nothing still binds the customer and booster.
	form := f.gameAccessForm(t, store, v.CoordinationID)
	row, err := f.auth.client.ConversationForm.Get(ctx, form.ID)
	if err != nil || row.BoosterID != f.booster.User.ID || row.RecipientID != f.buyer.User.ID || !strings.Contains(form.Audience, "booster") {
		t.Fatal("form not bound", err)
	}
	if _, err = f.auth.client.ServiceCase.Create().SetRequestHash(strings.Repeat("c", 64)).SetOrderID(v.OrderID).SetActiveOrderID(v.OrderID).SetUserID(f.buyer.User.ID).SetKind("dispute").SetPolicy(map[string]any{}).SetPreviousState("queued").SetCreatedAt(time.Unix(f.auth.clock.Load(), 0)).SetUpdatedAt(time.Unix(f.auth.clock.Load(), 0)).Save(ctx); err != nil {
		t.Fatal(err)
	}
	reason(v.CoordinationID, "open_case")
	in.RequestKey = uuid.NewString()
	if _, err = store.CreateForm(ctx, f.admin, v.CoordinationID, in); !errors.Is(err, identity.ErrForbidden) {
		t.Fatal("form sent during an open case", err)
	}
}

func TestClarityBlockersNextStepsAndPayPrivacy(t *testing.T) {
	f := fulfillmentDB(t)
	ctx := t.Context()
	store := chatForms(t, f.orderFixture)
	v := f.offer(t, f.paidOrder(t, "solo"))
	next := func(want string) fulfillment.View {
		t.Helper()
		value, err := f.work.Get(ctx, f.buyer, v.OrderID, "account")
		if err != nil || value.Next == nil || value.Next.Code != want {
			t.Fatalf("customer next: want %s, got %+v, %v", want, value.Next, err)
		}
		encoded, err := json.Marshal(value)
		if err != nil {
			t.Fatal(err)
		}
		for _, private := range []string{"pay_", "earnings", "Synthetic pay refusal", "work_needs"} {
			if strings.Contains(string(encoded), private) {
				t.Fatalf("customer response revealed %q: %s", private, encoded)
			}
		}
		return value
	}
	readiness, err := f.work.Readiness(ctx, f.admin, v.OrderID, "admin")
	if err != nil || readiness.Ready || readiness.Requirement != "pay_agreement" || !slices.Equal(requirements(readiness.Blockers), []string{"pay_agreement", "details", "game_access"}) || readiness.Blockers[0].State != "proposed" || readiness.Blockers[1].Fields[0] != "Player identifier" || readiness.Blockers[2].State != "no_form" {
		t.Fatalf("readiness: %+v, %v", readiness, err)
	}
	// Customer tasks rank ahead of pay, and unaccepted pay is never named.
	if value := next("add_details"); value.Next.Fields[0] != "Player identifier" {
		t.Fatal("next step did not name the field")
	}
	// A queued order cannot be paused before the booster accepts the job.
	_, err = f.work.Transition(ctx, f.booster, v.OrderID, "booster", "hold", updateWork(v))
	requireBlocked(t, err, "pay_agreement")
	_, err = f.work.Transition(ctx, f.booster, v.OrderID, "booster", "start", updateWork(v))
	requireBlocked(t, err, "pay_agreement")
	agreement, err := f.work.Earnings(ctx, f.booster, v.EarningsID, false)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.work.AcceptPay(ctx, f.booster, v.EarningsID, fulfillment.PayDecision{Version: agreement.Version + 1, AgreementID: agreement.Agreement.ID}, true); !errors.Is(err, fulfillment.ErrPayChanged) || !errors.Is(err, fulfillment.ErrConflict) {
		t.Fatal("stale pay decision", err)
	}
	const refusal = "Synthetic pay refusal reason"
	if _, err = f.work.AcceptPay(ctx, f.booster, v.EarningsID, fulfillment.PayDecision{Version: agreement.Version, AgreementID: agreement.Agreement.ID, Reason: refusal}, false); err != nil {
		t.Fatal(err)
	}
	readiness, err = f.work.Readiness(ctx, f.admin, v.OrderID, "admin")
	if err != nil || readiness.Blockers[0].State != "declined" || readiness.Blockers[0].Reason != refusal {
		t.Fatalf("declined blocker: %+v, %v", readiness.Blockers, err)
	}
	history, err := f.work.Earnings(ctx, f.admin, v.EarningsID, true)
	if err != nil || !slices.ContainsFunc(history.History, func(e fulfillment.PayEvent) bool { return e.Action == "declined" && e.Detail == refusal }) {
		t.Fatal("decline reason not stored", err)
	}
	events, err := f.auth.client.OrderEvent.Query().Where(orderevent.OrderIDEQ(v.OrderID)).All(ctx)
	if err != nil {
		t.Fatal(err)
	}
	for _, event := range events {
		if strings.Contains(event.Message, refusal) {
			t.Fatal("decline reason entered the customer-visible order log")
		}
	}
	next("add_details")
	latest, err := f.work.Earnings(ctx, f.admin, v.EarningsID, true)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.work.CancelPay(ctx, f.admin, v.EarningsID, fulfillment.PayDecision{Version: latest.Version, AgreementID: latest.Agreement.ID, Reason: "Synthetic withdrawn offer"}); err != nil {
		t.Fatal(err)
	}
	latest, err = f.work.Earnings(ctx, f.admin, v.EarningsID, true)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.work.ProposePay(ctx, f.admin, v.EarningsID, fulfillment.PayProposal{Version: latest.Version, RequestKey: uuid.NewString(), NetMinor: "1200", Terms: clarityPayTerms, Reason: "Synthetic improved offer"}); err != nil {
		t.Fatal(err)
	}
	offered, err := f.work.Earnings(ctx, f.booster, v.EarningsID, false)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.work.AcceptPay(ctx, f.booster, v.EarningsID, fulfillment.PayDecision{Version: offered.Version, AgreementID: offered.Agreement.ID}, true); err != nil {
		t.Fatal(err)
	}
	v, err = f.work.Get(ctx, f.buyer, v.OrderID, "account")
	if err != nil {
		t.Fatal(err)
	}
	_, err = f.work.Transition(ctx, f.booster, v.OrderID, "booster", "start", updateWork(v))
	var issues *fulfillment.Blocked
	if !errors.As(err, &issues) || issues.Requirement != "details" || len(issues.Issues) != 1 {
		t.Fatal("details blocker", err)
	}
	f.handoff(t, v)
	next("await_access_form")
	// An unbound form never counts, so it does not read as sent.
	unbound, err := f.auth.client.ConversationForm.Create().SetConversationID(v.CoordinationID).SetCreatedBy(f.admin.User.ID).SetRecipientID(f.buyer.User.ID).SetMode(conversationform.ModeRequest).SetPurpose(conversationform.PurposeGameAccess).SetResourceID(v.OrderID).SetTitle("Old form").SetFields([]map[string]any{}).SetHasSecure(true).SetRequestKey(uuid.NewString()).SetRequestHash(strings.Repeat("d", 64)).SetExpiresAt(time.Unix(f.auth.clock.Load(), 0).Add(time.Hour)).SetCreatedAt(time.Unix(f.auth.clock.Load(), 0)).SetUpdatedAt(time.Unix(f.auth.clock.Load(), 0)).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	readiness, err = f.work.Readiness(ctx, f.booster, v.OrderID, "booster")
	if err != nil || readiness.Requirement != "game_access" || readiness.Blockers[0].State != "unbound_form" {
		t.Fatalf("unbound form: %+v, %v", readiness.Blockers, err)
	}
	next("await_access_form")
	if err = f.auth.client.ConversationForm.DeleteOneID(unbound.ID).Exec(ctx); err != nil {
		t.Fatal(err)
	}
	form := f.gameAccessForm(t, store, v.CoordinationID)
	if value := next("complete_access_form"); value.Next.FormID != form.ID {
		t.Fatal("next step lost the form", value.Next)
	}
	readiness, err = f.work.Readiness(ctx, f.admin, v.OrderID, "admin")
	if err != nil || readiness.Blockers[0].State != "form_sent" {
		t.Fatalf("sent form: %+v, %v", readiness.Blockers, err)
	}
	if _, err = f.auth.db.ExecContext(ctx, "UPDATE conversation_forms SET expires_at=? WHERE id=?", time.Unix(f.auth.clock.Load(), 0).Add(-time.Minute).UTC(), form.ID); err != nil {
		t.Fatal(err)
	}
	next("await_access_form")
	readiness, err = f.work.Readiness(ctx, f.admin, v.OrderID, "admin")
	if err != nil || readiness.Blockers[0].State != "expired" {
		t.Fatalf("expired form: %+v, %v", readiness.Blockers, err)
	}
	form = f.gameAccessForm(t, store, v.CoordinationID)
	if _, err = store.ReplyForm(ctx, f.buyer, v.CoordinationID, form.ID, conversations.FormReply{Version: form.Version, RequestKey: uuid.NewString(), Answers: map[string]string{"region": "A", "access": "synthetic access"}}); err != nil {
		t.Fatal(err)
	}
	next("team_working")
	readiness, err = f.work.Readiness(ctx, f.booster, v.OrderID, "booster")
	if err != nil || !readiness.Ready || len(readiness.Blockers) != 0 {
		t.Fatalf("ready: %+v, %v", readiness, err)
	}
	if _, err = f.auth.client.OrderContract.Update().SetCapacityHeld(false).Save(ctx); err != nil {
		t.Fatal(err)
	}
	together := f.handoff(t, f.assign(t, f.paid(t, "duo")))
	v = together
	next("propose_session")
	window, start := f.availability(t)
	f.propose(t, together, window, start)
	next("session_proposed")
	readiness, err = f.work.Readiness(ctx, f.admin, together.OrderID, "admin")
	if err != nil || readiness.Blockers[0].Requirement != "confirmed_session" || readiness.Blockers[0].State != "proposed" {
		t.Fatalf("proposed session: %+v, %v", readiness.Blockers, err)
	}
}

func TestClarityBookingErrorsAreSpecific(t *testing.T) {
	f := fulfillmentDB(t)
	ctx := t.Context()
	v := f.handoff(t, f.assign(t, f.paid(t, "duo")))
	window, start := f.availability(t)
	current, err := f.work.Get(ctx, f.buyer, v.OrderID, "account")
	if err != nil {
		t.Fatal(err)
	}
	propose := func(at time.Time) error {
		_, e := f.work.ProposeBooking(ctx, f.buyer, v.OrderID, fulfillment.BookingInput{WorkVersion: current.Version, RequestKey: uuid.NewString(), AvailabilityID: window.ID, Start: localInstant(at), End: localInstant(at.Add(15 * time.Minute)), Note: "Synthetic proposal"})
		if e == nil {
			current, e = f.work.Get(ctx, f.buyer, v.OrderID, "account")
		}
		return e
	}
	if err = propose(start.Add(5 * time.Hour)); !errors.Is(err, fulfillment.ErrBookingSlotTaken) {
		t.Fatal("time outside the window", err)
	}
	for i := range 5 {
		if err = propose(start.Add(time.Duration(i) * 20 * time.Minute)); err != nil {
			t.Fatal(err)
		}
	}
	if err = propose(start.Add(2 * time.Hour)); !errors.Is(err, fulfillment.ErrBookingProposals) {
		t.Fatal("sixth proposal", err)
	}
	if _, err = f.auth.client.StaffProfile.UpdateOneID(f.booster.User.ID).SetEnabled(false).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if err = propose(start.Add(3 * time.Hour)); !errors.Is(err, fulfillment.ErrBookingAvailability) {
		t.Fatal("availability off", err)
	}
	if _, err = f.work.Assign(ctx, f.admin, v.OrderID, fulfillment.Assignment{Version: current.Version, OrderVersion: current.OrderVersion, AssignedID: uuid.NewString(), Reason: "Ineligible", PayNetMinor: "1000", PayTerms: clarityPayTerms, PayRequestKey: uuid.NewString()}); !errors.Is(err, fulfillment.ErrBoosterIneligible) {
		t.Fatal("ineligible booster", err)
	}
}

func TestClarityStatusChangesAndLatestUpdate(t *testing.T) {
	f := fulfillmentDB(t)
	f.auth.alerts.seeded = []string{"completed"}
	ctx := t.Context()
	store := chatForms(t, f.orderFixture)
	if _, err := f.auth.client.User.UpdateOneID(f.admin.User.ID).SetStaffAlias(claritySecretAlias).Save(ctx); err != nil {
		t.Fatal(err)
	}
	v := f.handoff(t, f.assign(t, f.paid(t, "solo")))
	form := f.gameAccessForm(t, store, v.CoordinationID)
	if _, err := store.ReplyForm(ctx, f.buyer, v.CoordinationID, form.ID, conversations.FormReply{Version: form.Version, RequestKey: uuid.NewString(), Answers: map[string]string{"region": "A", "access": "synthetic access"}}); err != nil {
		t.Fatal(err)
	}
	v, err := f.work.Get(ctx, f.booster, v.OrderID, "booster")
	if err != nil {
		t.Fatal(err)
	}
	step := func(p *identity.Principal, audience, action string, update fulfillment.Update) {
		t.Helper()
		var e error
		if v, e = f.work.Transition(ctx, p, v.OrderID, audience, action, update); e != nil {
			t.Fatal(action, e)
		}
	}
	step(f.booster, "booster", "start", updateWork(v))
	if v.LastChange == nil || v.LastChange.FromState != "queued" || v.LastChange.ToState != "in_progress" || v.LastChange.ByKind != "booster" || v.LastChange.ByLabel != "Synthetic booster" || v.LastChange.Note == "" {
		t.Fatalf("start: %+v", v.LastChange)
	}
	update := updateWork(v)
	update.Progress = 40
	step(f.booster, "booster", "progress", update)
	if v.LastChange.Action != "progress" || v.LastChange.FromState != "" || v.LastChange.ToState != "" {
		t.Fatalf("progress has no from: %+v", v.LastChange)
	}
	step(f.admin, "admin", "hold", updateWork(v))
	if v.LastChange.FromState != "in_progress" || v.LastChange.ToState != "on_hold" || v.LastChange.ByLabel != claritySecretAlias {
		t.Fatalf("admin view of hold: %+v", v.LastChange)
	}
	seen, err := f.work.Get(ctx, f.buyer, v.OrderID, "account")
	if err != nil || seen.LastChange.ByLabel != "PLAYORA support" || seen.LastChange.ByKind != "support" {
		t.Fatalf("customer view of hold: %+v, %v", seen.LastChange, err)
	}
	seen, err = f.work.Get(ctx, f.booster, v.OrderID, "booster")
	if err != nil || seen.LastChange.ByLabel != "PLAYORA support" {
		t.Fatalf("booster view of hold: %+v, %v", seen.LastChange, err)
	}
	step(f.booster, "booster", "resume", updateWork(v))
	step(f.booster, "booster", "submit_completion", updateWork(v))
	v, err = f.work.Assign(ctx, f.admin, v.OrderID, fulfillment.Assignment{Version: v.Version, OrderVersion: v.OrderVersion, AssignedID: f.second.User.ID, Reason: "Synthetic reassignment", PayNetMinor: "1000", PayTerms: clarityPayTerms, PayRequestKey: uuid.NewString()})
	if err != nil {
		t.Fatal(err)
	}
	if v.State != "on_hold" || v.LastChange.Action != "reassigned" || v.LastChange.FromState != "in_progress" || v.LastChange.ToState != "on_hold" {
		t.Fatalf("reassignment: %s %+v", v.State, v.LastChange)
	}
	want := map[string][2]string{"start": {"queued", "in_progress"}, "hold": {"in_progress", "on_hold"}, "resume": {"on_hold", "in_progress"}, "reassigned": {"in_progress", "on_hold"}, "progress": {}, "assigned": {}, "created": {}}
	for _, viewer := range []struct {
		p     *identity.Principal
		admin bool
	}{{f.buyer, false}, {f.admin, true}} {
		events, e := f.store.Events(ctx, viewer.p, v.OrderID, viewer.admin, 0)
		if e != nil || len(events) == 0 {
			t.Fatal(e)
		}
		for _, event := range events {
			if expected, ok := want[event.Action]; ok && (event.FromState != expected[0] || event.ToState != expected[1]) {
				t.Errorf("%s: %s→%s", event.Action, event.FromState, event.ToState)
			}
			if !viewer.admin && event.ActorLabel == claritySecretAlias {
				t.Errorf("customer learned the administrator's name on %s", event.Action)
			}
			if event.ActorKind == "" || event.ActorLabel == "" {
				t.Errorf("%s has no actor: %+v", event.Action, event)
			}
		}
	}
	// An order event in another kind never derives a status, even for the same action.
	shop := f.paid(t, "solo")
	if _, err = f.auth.db.ExecContext(ctx, "UPDATE orders SET kind='shop' WHERE id=?", shop.Order.ID); err != nil {
		t.Fatal(err)
	}
	if _, err = f.auth.client.OrderEvent.Create().SetOrderID(shop.Order.ID).SetVersion(shop.Order.Version + 50).SetAction("approve_completion").SetMessage("Done").SetActorID(f.admin.User.ID).SetActorRole(f.admin.User.Role).Save(ctx); err != nil {
		t.Fatal(err)
	}
	events, err := f.store.Events(ctx, f.buyer, shop.Order.ID, false, 0)
	if err != nil {
		t.Fatal(err)
	}
	for _, event := range events {
		if event.FromState != "" || event.ToState != "" {
			t.Fatalf("shop event carried a status change: %+v", event)
		}
	}
}

func TestClarityGameIDsLockOnceWorkStartsAndAuditLabelsOnly(t *testing.T) {
	f := fulfillmentDB(t)
	ctx := t.Context()
	store := chatForms(t, f.orderFixture)
	const privateID = "9988776655"
	v := f.assign(t, f.paid(t, "solo"))
	save := func(value string) (fulfillment.View, error) {
		raw, err := json.Marshal(value)
		if err != nil {
			t.Fatal(err)
		}
		return f.work.SaveHandoff(ctx, f.buyer, v.OrderID, fulfillment.Handoff{Version: v.Version, OrderVersion: v.OrderVersion, Answers: catalog.Answers{"player": raw}})
	}
	saved, err := save(privateID)
	if err != nil {
		t.Fatal(err)
	}
	event, err := f.auth.client.OrderEvent.Query().Where(orderevent.OrderIDEQ(v.OrderID), orderevent.ActionEQ("handoff_updated")).Only(ctx)
	if err != nil || event.Message != "Details updated: Player identifier." || strings.Contains(event.Message, privateID) {
		t.Fatal("audit message", event, err)
	}
	// Saving the same value again records nothing.
	v = saved
	unchanged, err := save(privateID)
	if err != nil || unchanged.Version != saved.Version {
		t.Fatal("unchanged save wrote", err)
	}
	form := f.gameAccessForm(t, store, v.CoordinationID)
	if _, err = store.ReplyForm(ctx, f.buyer, v.CoordinationID, form.ID, conversations.FormReply{Version: form.Version, RequestKey: uuid.NewString(), Answers: map[string]string{"region": "A", "access": "synthetic access"}}); err != nil {
		t.Fatal(err)
	}
	v, err = f.work.Get(ctx, f.booster, v.OrderID, "booster")
	if err != nil {
		t.Fatal(err)
	}
	if v, err = f.work.Transition(ctx, f.booster, v.OrderID, "booster", "start", updateWork(v)); err != nil {
		t.Fatal(err)
	}
	if _, err = save("other"); !errors.Is(err, fulfillment.ErrDetailsLocked) {
		t.Fatal("IDs changed while in progress", err)
	}
	if v, err = f.work.Transition(ctx, f.booster, v.OrderID, "booster", "hold", updateWork(v)); err != nil {
		t.Fatal("booster cannot pause started work", err)
	}
	if v, err = save("other"); err != nil {
		t.Fatal("IDs locked while on hold", err)
	}
	shared := slices.IndexFunc(v.Shared, func(field fulfillment.SharedField) bool { return field.Key == "player" })
	if shared < 0 || v.Shared[shared].Display != "other" || v.Shared[shared].Group != "player" || v.Shared[shared].Type != "short_text" {
		t.Fatalf("shared field: %+v", v.Shared)
	}
}

func TestClarityNoticesReachTheRightPeopleWithoutPayDetail(t *testing.T) {
	f := fulfillmentDB(t)
	ctx := t.Context()
	store := chatForms(t, f.orderFixture)
	notices, err := notifications.New(f.auth.client, f.auth.service, "https://playora.example.test")
	if err != nil {
		t.Fatal(err)
	}
	labels := func(p *identity.Principal) []string {
		t.Helper()
		page, e := notices.List(ctx, p, "")
		if e != nil {
			t.Fatal(e)
		}
		result := []string{}
		for _, notice := range page.Notifications {
			result = append(result, notice.Label)
		}
		return result
	}
	want := func(p *identity.Principal, label string) {
		t.Helper()
		if got := labels(p); !slices.Contains(got, label) {
			t.Fatalf("missing %q in %q", label, got)
		}
	}
	detail := f.paid(t, "solo")
	sender := &activitySender{}
	v, err := f.work.Assign(ctx, f.admin, detail.Order.ID, fulfillment.Assignment{OrderVersion: detail.Order.Version, AssignedID: f.booster.User.ID, Reason: "Assign reviewed work", PayNetMinor: "1000", PayTerms: clarityPayTerms, PayRequestKey: uuid.NewString()})
	if err != nil {
		t.Fatal(err)
	}
	want(f.booster, "You have a new order")
	// The customer is asked for game IDs only while they are missing.
	assigned, err := f.auth.client.Notification.Query().Where(notification.UserIDEQ(f.buyer.User.ID), notification.ResourceIDEQ(v.OrderID), notification.KindEQ("order_customer")).Order(notification.ByCreatedAt()).All(ctx)
	if err != nil || len(assigned) == 0 {
		t.Fatal("assignment notice", err)
	}
	payload, err := json.Marshal(map[string]string{"notification_id": assigned[len(assigned)-1].ID})
	if err != nil {
		t.Fatal(err)
	}
	if err = notices.EmailHandler(sender)(ctx, jobs.Job{Payload: payload}); err != nil || len(sender.sent) != 1 || !strings.Contains(sender.sent[0].Subject, "Add your game IDs") {
		t.Fatal("game ID email", sender.sent, err)
	}
	agreement, err := f.work.Earnings(ctx, f.booster, v.EarningsID, false)
	if err != nil {
		t.Fatal(err)
	}
	const refusal = "Synthetic refusal that stays private"
	if _, err = f.work.AcceptPay(ctx, f.booster, v.EarningsID, fulfillment.PayDecision{Version: agreement.Version, AgreementID: agreement.Agreement.ID, Reason: refusal}, false); err != nil {
		t.Fatal(err)
	}
	want(f.admin, "Booster declined the pay")
	latest, err := f.work.Earnings(ctx, f.admin, v.EarningsID, true)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.work.CancelPay(ctx, f.admin, v.EarningsID, fulfillment.PayDecision{Version: latest.Version, AgreementID: latest.Agreement.ID, Reason: "Synthetic withdrawn offer"}); err != nil {
		t.Fatal(err)
	}
	latest, err = f.work.Earnings(ctx, f.admin, v.EarningsID, true)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.work.ProposePay(ctx, f.admin, v.EarningsID, fulfillment.PayProposal{Version: latest.Version, RequestKey: uuid.NewString(), NetMinor: "1200", Terms: clarityPayTerms, Reason: "Synthetic improved offer"}); err != nil {
		t.Fatal(err)
	}
	want(f.booster, "You have a new pay offer")
	offered, err := f.work.Earnings(ctx, f.booster, v.EarningsID, false)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.work.AcceptPay(ctx, f.booster, v.EarningsID, fulfillment.PayDecision{Version: offered.Version, AgreementID: offered.Agreement.ID}, true); err != nil {
		t.Fatal(err)
	}
	want(f.admin, "Booster accepted the pay")
	v, err = f.work.Get(ctx, f.buyer, v.OrderID, "account")
	if err != nil {
		t.Fatal(err)
	}
	v = f.handoff(t, v)
	form := f.gameAccessForm(t, store, v.CoordinationID)
	if _, err = store.ReplyForm(ctx, f.buyer, v.CoordinationID, form.ID, conversations.FormReply{Version: form.Version, RequestKey: uuid.NewString(), Answers: map[string]string{"region": "A", "access": "synthetic access"}}); err != nil {
		t.Fatal(err)
	}
	want(f.admin, "Customer answered the sign-in form")
	v, err = f.work.Get(ctx, f.booster, v.OrderID, "booster")
	if err != nil {
		t.Fatal(err)
	}
	if v, err = f.work.Transition(ctx, f.booster, v.OrderID, "booster", "start", updateWork(v)); err != nil {
		t.Fatal(err)
	}
	if v, err = f.work.Transition(ctx, f.booster, v.OrderID, "booster", "hold", updateWork(v)); err != nil {
		t.Fatal(err)
	}
	want(f.admin, "Booster put an order on hold")
	if v, err = f.work.Transition(ctx, f.admin, v.OrderID, "admin", "resume", updateWork(v)); err != nil {
		t.Fatal(err)
	}
	if v, err = f.work.Transition(ctx, f.admin, v.OrderID, "admin", "hold", updateWork(v)); err != nil {
		t.Fatal(err)
	}
	want(f.booster, "PLAYORA support paused your order")
	if v, err = f.work.Transition(ctx, f.admin, v.OrderID, "admin", "resume", updateWork(v)); err != nil {
		t.Fatal(err)
	}
	if v, err = f.work.Transition(ctx, f.booster, v.OrderID, "booster", "submit_completion", updateWork(v)); err != nil {
		t.Fatal(err)
	}
	want(f.admin, "Work sent for your approval")
	if v, err = f.work.Transition(ctx, f.admin, v.OrderID, "admin", "return_completion", updateWork(v)); err != nil {
		t.Fatal(err)
	}
	want(f.booster, "More work is needed on your order")
	if v, err = f.work.Transition(ctx, f.booster, v.OrderID, "booster", "submit_completion", updateWork(v)); err != nil {
		t.Fatal(err)
	}
	if v, err = f.work.Transition(ctx, f.admin, v.OrderID, "admin", "approve_completion", updateWork(v)); err != nil {
		t.Fatal(err)
	}
	want(f.booster, "Your work was approved")
	earned, err := f.work.Earnings(ctx, f.admin, v.EarningsID, true)
	if err != nil || !earned.ReleaseEligible {
		t.Fatal("release", earned.ReleaseBlocks, err)
	}
	if _, err = f.work.ReleasePay(ctx, f.admin, v.EarningsID, fulfillment.PayDecision{Version: earned.Version, AgreementID: earned.Agreement.ID, Reason: "Synthetic release reason"}); err != nil {
		t.Fatal(err)
	}
	want(f.booster, "Your pay was released")
	for _, staff := range []struct {
		p        *identity.Principal
		audience string
	}{{f.admin, "admin"}, {f.booster, "booster"}} {
		seen, e := f.work.Get(ctx, staff.p, v.OrderID, staff.audience)
		if e != nil || !seen.PayReleased {
			t.Fatal("staff cannot see the release", staff.audience, e)
		}
	}
	customer, err := f.work.Get(ctx, f.buyer, v.OrderID, "account")
	if err != nil || customer.PayReleased {
		t.Fatal("release state reached the customer", err)
	}
	encoded, err := json.Marshal(customer)
	if err != nil || strings.Contains(string(encoded), "pay_") {
		t.Fatal("customer response carried pay state", err)
	}
	// A completed order can still email its booster, naming no amount.
	notice, err := f.auth.client.Notification.Query().Where(notification.UserIDEQ(f.booster.User.ID), notification.ResourceIDEQ(v.OrderID), notification.KindEQ("order_staff")).Order(notification.ByID(sql.OrderDesc())).First(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if payload, err = json.Marshal(map[string]string{"notification_id": notice.ID}); err != nil {
		t.Fatal(err)
	}
	if err = notices.EmailHandler(sender)(ctx, jobs.Job{Payload: payload}); err != nil || len(sender.sent) != 2 || !strings.Contains(sender.sent[1].Subject, "Your pay was released") || strings.Contains(sender.sent[1].Body, "1200") {
		t.Fatal("pay release email", sender.sent, err)
	}
	// No pay wording or admin kind ever reaches the customer's list or email.
	rows, err := f.auth.client.Notification.Query().Where(notification.UserIDEQ(f.buyer.User.ID)).All(ctx)
	if err != nil {
		t.Fatal(err)
	}
	for _, row := range rows {
		if row.Kind == "order_admin" || row.Kind == "order_staff" {
			t.Fatal("staff notice reached the customer", row.Kind)
		}
	}
	for _, label := range labels(f.buyer) {
		if strings.Contains(strings.ToLower(label), "pay") {
			t.Fatal("customer notice mentioned pay", label)
		}
	}
	admins, err := f.auth.client.Notification.Query().Where(notification.UserIDEQ(f.admin.User.ID), notification.KindEQ("order_admin")).All(ctx)
	if err != nil || len(admins) == 0 {
		t.Fatal("admin notices", err)
	}
	for _, row := range admins {
		if row.EmailState != notification.EmailStateSuppressed {
			t.Fatal("in-app notice queued an email", row.EmailState)
		}
	}
	// Paid and settled orders keep their financial state untouched by any of this.
	settled, err := f.auth.client.OrderContract.Query().Where(ordercontract.ActiveOrderIDEQ(v.OrderID), ordercontract.PaymentStateEQ(ordercontract.PaymentStateSettled)).Exist(ctx)
	if err != nil || !settled {
		t.Fatal("contract state changed", err)
	}
}

func TestClarityPlayTogetherSessionNoticesReachBothStaff(t *testing.T) {
	f := fulfillmentDB(t)
	ctx := t.Context()
	notices, err := notifications.New(f.auth.client, f.auth.service, "https://playora.example.test")
	if err != nil {
		t.Fatal(err)
	}
	want := func(p *identity.Principal, label string) {
		t.Helper()
		page, e := notices.List(ctx, p, "")
		if e != nil || !slices.ContainsFunc(page.Notifications, func(notice notifications.View) bool { return notice.Label == label }) {
			t.Fatalf("missing %q: %+v, %v", label, page.Notifications, e)
		}
	}
	v := f.handoff(t, f.assign(t, f.paid(t, "duo")))
	window, start := f.availability(t)
	proposal := f.propose(t, v, window, start)
	want(f.admin, "Customer suggested a play time")
	want(f.booster, "The customer suggested a play time")
	if _, err = f.work.ChangeBooking(ctx, f.admin, v.OrderID, proposal.ID, "admin", "confirm", fulfillment.BookingAction{Version: proposal.Version, Note: "Confirmed by support"}); err != nil {
		t.Fatal(err)
	}
	want(f.booster, "Your play session was confirmed")
}

func TestClarityCaseAndReversalUpdatesStaySafeForBoosters(t *testing.T) {
	f := fulfillmentDB(t)
	ctx := t.Context()
	v := f.handoff(t, f.assign(t, f.paid(t, "duo")))
	v = f.book(t, v)
	v, err := f.work.Transition(ctx, f.booster, v.OrderID, "booster", "start", updateWork(v))
	if err != nil {
		t.Fatal(err)
	}
	const caseMessage = "A service case was opened. Active work is held while it is reviewed."
	const reversal = "The provider reported a reversal. Financial review is required before work can continue."
	const resolved = "The service case was resolved. Review its decision and refund history for the agreed outcome."
	for at, event := range []struct{ action, message, boosterAction, boosterNote string }{
		{"case_opened", caseMessage, "review_hold", "Work is on hold while PLAYORA reviews this order."},
		{"payment_reversed", reversal, "review_hold", "Work is on hold while PLAYORA reviews this order."},
		{"case_resolved", resolved, "review_finished", "PLAYORA finished reviewing this order."},
	} {
		if _, err = f.auth.client.OrderEvent.Create().SetOrderID(v.OrderID).SetVersion(v.OrderVersion + 10 + at).SetAction(event.action).SetMessage(event.message).SetActorID("").SetActorRole("system").Save(ctx); err != nil {
			t.Fatal(err)
		}
		booster, e := f.work.Get(ctx, f.booster, v.OrderID, "booster")
		if e != nil || booster.LastChange == nil || booster.LastChange.Action != event.boosterAction || booster.LastChange.Note != event.boosterNote || booster.LastChange.ByLabel != "PLAYORA" {
			t.Fatalf("booster update for %s: %+v, %v", event.action, booster.LastChange, e)
		}
		encoded, e := json.Marshal(booster.LastChange)
		if e != nil || strings.Contains(string(encoded), "payment") || strings.Contains(string(encoded), "case") {
			t.Fatalf("booster learned why: %s, %v", encoded, e)
		}
		admin, e := f.work.Get(ctx, f.admin, v.OrderID, "admin")
		if e != nil || admin.LastChange.Action != event.action || admin.LastChange.Note != event.message {
			t.Fatalf("admin update for %s: %+v, %v", event.action, admin.LastChange, e)
		}
		customer, e := f.work.Get(ctx, f.buyer, v.OrderID, "account")
		if e != nil || customer.LastChange.Action != event.action || customer.LastChange.Note != event.message {
			t.Fatalf("customer update for %s: %+v, %v", event.action, customer.LastChange, e)
		}
	}
}

func TestClarityPollingCannotLockOutChanges(t *testing.T) {
	f := fulfillmentDB(t)
	ctx := t.Context()
	token, buyer := f.auth.login(t, "ratefulfillmentbuyer@example.test")
	f.buyer = buyer
	v := f.assign(t, f.paid(t, "solo"))
	handler := httpapi.New(f.auth.db.PingContext, slog.New(slog.DiscardHandler), false, f.auth.service.Register, f.work.Register)
	cookie := &http.Cookie{Name: "bp-customer-session", Value: token, Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode}
	bootstrap := httptest.NewRecorder()
	r := httptest.NewRequestWithContext(ctx, http.MethodGet, "/api/v1/auth/session", nil)
	r.AddCookie(cookie)
	handler.ServeHTTP(bootstrap, r)
	var session struct {
		CSRF string `json:"csrf_token"`
	}
	if err := json.Unmarshal(bootstrap.Body.Bytes(), &session); err != nil {
		t.Fatal(err)
	}
	response := bootstrap.Result()
	cookies := response.Cookies()
	if err := response.Body.Close(); err != nil {
		t.Fatal(err)
	}
	call := func(method, path string, body []byte) int {
		request := httptest.NewRequestWithContext(ctx, method, path, bytes.NewReader(body))
		request.AddCookie(cookie)
		for _, c := range cookies {
			request.AddCookie(c)
		}
		request.Header.Set("Content-Type", "application/json")
		request.Header.Set("Origin", "http://localhost")
		request.Header.Set("X-Csrf-Token", session.CSRF)
		out := httptest.NewRecorder()
		handler.ServeHTTP(out, request)
		return out.Code
	}
	path := "/api/v1/fulfillment/" + v.OrderID
	body, err := json.Marshal(fulfillment.Handoff{Version: v.Version, OrderVersion: v.OrderVersion, Answers: catalog.Answers{"player": json.RawMessage(`"123"`)}})
	if err != nil {
		t.Fatal(err)
	}
	// Spending the whole change allowance must leave reads working.
	for range 300 {
		if _, err = f.auth.service.Throttle(ctx, "fulfillment-account", "user:"+buyer.User.ID, 300, time.Hour); err != nil {
			t.Fatal(err)
		}
	}
	if code := call(http.MethodGet, path, nil); code != http.StatusOK {
		t.Fatal("read shared the change allowance", code)
	}
	if code := call(http.MethodPost, path+"/handoff", body); code != http.StatusTooManyRequests {
		t.Fatal("change allowance not enforced", code)
	}
}

func TestClarityOldAnswerNamesOrSkipsTheDependentGameID(t *testing.T) {
	f := fulfillmentDB(t)
	ctx := t.Context()
	store := chatForms(t, f.orderFixture)
	// Rewrites one accepted order the way a later rule change leaves it.
	aged := func(v fulfillment.View, values ...string) fulfillment.View {
		t.Helper()
		row, err := f.auth.client.Order.Get(ctx, v.OrderID)
		if err != nil {
			t.Fatal(err)
		}
		raw, err := json.Marshal(row.Snapshot)
		if err != nil {
			t.Fatal(err)
		}
		var release catalog.Release
		if err = json.Unmarshal(raw, &release); err != nil {
			t.Fatal(err)
		}
		fields := release.Configuration.Services[0].Fields
		at := slices.IndexFunc(fields, func(field catalog.Field) bool { return field.Key == "player" })
		fields[at].VisibleWhen = &catalog.Condition{Op: "in", Field: "mode", Values: values}
		snapshot, err := json.Marshal(release)
		if err != nil {
			t.Fatal(err)
		}
		answers, err := json.Marshal(map[string]any{"mode": "retired_option"})
		if err != nil {
			t.Fatal(err)
		}
		if _, err = f.auth.db.ExecContext(ctx, "UPDATE orders SET snapshot=?,answers=? WHERE id=?", snapshot, answers, v.OrderID); err != nil {
			t.Fatal(err)
		}
		if v, err = f.work.Get(ctx, f.buyer, v.OrderID, "account"); err != nil {
			t.Fatal(err)
		}
		return v
	}
	v := aged(f.assign(t, f.paid(t, "solo")), "retired_option")
	if v.Next == nil || v.Next.Code != "add_details" || !slices.Equal(v.Next.Fields, []string{"Player identifier"}) {
		t.Fatalf("required ID not named: %+v", v.Next)
	}
	readiness, err := f.work.Readiness(ctx, f.booster, v.OrderID, "booster")
	if err != nil || readiness.Requirement != "details" {
		t.Fatalf("start not blocked: %+v, %v", readiness, err)
	}
	v, err = f.work.SaveHandoff(ctx, f.buyer, v.OrderID, fulfillment.Handoff{Version: v.Version, OrderVersion: v.OrderVersion, Answers: catalog.Answers{"player": json.RawMessage(`"123"`)}})
	if err != nil {
		t.Fatal("customer could not supply the ID", err)
	}
	if v.Next == nil || v.Next.Code != "await_access_form" {
		t.Fatalf("after saving: %+v", v.Next)
	}
	form := f.gameAccessForm(t, store, v.CoordinationID)
	if _, err = store.ReplyForm(ctx, f.buyer, v.CoordinationID, form.ID, conversations.FormReply{Version: form.Version, RequestKey: uuid.NewString(), Answers: map[string]string{"region": "A", "access": "synthetic access"}}); err != nil {
		t.Fatal(err)
	}
	if v, err = f.work.Get(ctx, f.booster, v.OrderID, "booster"); err != nil {
		t.Fatal(err)
	}
	if _, err = f.work.Transition(ctx, f.booster, v.OrderID, "booster", "start", updateWork(v)); err != nil {
		t.Fatal("start blocked after the ID was supplied", err)
	}
	// False on the stored answer: nothing to ask for, and Start is not blocked by it.
	if _, err = f.auth.client.OrderContract.Update().SetCapacityHeld(false).Save(ctx); err != nil {
		t.Fatal(err)
	}
	v = aged(f.assign(t, f.paid(t, "solo")), "solo")
	if v.Next == nil || v.Next.Code != "await_access_form" || len(v.Next.Fields) != 0 {
		t.Fatalf("hidden ID demanded: %+v", v.Next)
	}
	form = f.gameAccessForm(t, store, v.CoordinationID)
	if _, err = store.ReplyForm(ctx, f.buyer, v.CoordinationID, form.ID, conversations.FormReply{Version: form.Version, RequestKey: uuid.NewString(), Answers: map[string]string{"region": "A", "access": "synthetic access"}}); err != nil {
		t.Fatal(err)
	}
	if v, err = f.work.Get(ctx, f.booster, v.OrderID, "booster"); err != nil {
		t.Fatal(err)
	}
	if _, err = f.work.Transition(ctx, f.booster, v.OrderID, "booster", "start", updateWork(v)); err != nil {
		t.Fatal("hidden ID blocked start for good", err)
	}
}
