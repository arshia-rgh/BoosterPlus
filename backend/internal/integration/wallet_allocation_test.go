//go:build integration

package integration

import (
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"net/url"
	"slices"
	"strings"
	"sync"
	"testing"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

func TestWalletMultipleGrantLotsRestoreOriginalRestrictions(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	owner := privacyOwner(t, f.base)
	inputs := []payments.WalletGrantInput{
		{RequestKey: uuid.NewString(), AmountMinor: "500", Categories: []string{"shop", "accounts"}, Reason: "Private first grant approval.", CustomerMessage: "First account and shop credit"},
		{RequestKey: uuid.NewString(), AmountMinor: "500", Categories: []string{"shop", "boosting"}, Reason: "Private second grant approval.", CustomerMessage: "Second boost and shop credit"},
	}
	grants := make([]payments.WalletGrant, 2)
	for i, input := range inputs {
		r, err := f.store.GrantWallet(ctx, owner, f.base.buyer.User.ID, input)
		if err != nil {
			t.Fatal(err)
		}
		grants[i] = r.Grant
		f.base.auth.clock.Add(1)
	}
	if err := f.base.auth.service.SystemTransaction(ctx, func(tx *ent.Tx) error {
		return walletledger.Credit(ctx, tx, f.base.buyer.User.ID, "fixture", uuid.NewString(), "234", f.base.buyer.User.CreatedAt)
	}); err != nil {
		t.Fatal(err)
	}
	policy := publishWalletPolicy(t, f)
	detail, _, _ := shopPaymentOrder(t, f)
	funding, err := f.store.PreviewWalletFunding(ctx, f.base.buyer, detail.Order.ID, detail.Contract.ID)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.store.Start(ctx, f.base.buyer, detail.Order.ID, payments.StartInput{Wallet: true, ContractID: detail.Contract.ID, PolicyID: policy, AcceptPolicy: true, FundingToken: funding.FundingToken}); err != nil {
		t.Fatal(err)
	}
	history, err := f.store.History(ctx, f.base.buyer, detail.Order.ID, false)
	if err != nil || len(history.Receipts) != 1 || history.Receipts[0].WalletFunding == nil {
		t.Fatal(history, err)
	}
	entryID := history.Receipts[0].WalletFunding.EntryID
	entry, err := f.store.ActivityEntry(ctx, f.base.buyer, "", entryID, false)
	if err != nil || entry.Sources == nil || len(*entry.Sources) != 2 {
		t.Fatal("original grant allocations missing", entry, err)
	}
	for i, source := range *entry.Sources {
		if source.GrantID != grants[i].ID || source.AmountMinor != "-500" || source.CustomerMessage != inputs[i].CustomerMessage || !slices.Equal(source.Categories, inputs[i].Categories) || source.Href != "/account/wallet?grant="+grants[i].ID {
			t.Fatal("purchase changed original grant context", source)
		}
	}
	if _, err = f.store.ActivityEntry(ctx, f.base.other, "", entryID, false); !ent.IsNotFound(err) {
		t.Fatal("foreign allocation receipt disclosed", err)
	}
	staffEntry, err := f.store.ActivityEntry(ctx, owner, f.base.buyer.User.ID, entryID, true)
	if err != nil || staffEntry.Sources == nil || (*staffEntry.Sources)[0].Href != "/admin/finance/wallets/"+f.base.buyer.User.ID+"?grant="+grants[0].ID {
		t.Fatal("staff grant link lost recipient", staffEntry, err)
	}
	c, err := f.store.OpenCase(ctx, f.base.buyer, detail.Order.ID, false, payments.CaseInput{RequestKey: uuid.NewString(), Kind: "cancellation", Note: "Review the two original promotional funding lots."})
	if err != nil {
		t.Fatal(err)
	}
	c, err = f.store.ChangeCase(ctx, f.base.admin, c.ID, "decide", true, payments.CaseChange{Version: c.Version, Outcome: "retain", Note: "Review partial refunds against the exact original grant sources."})
	if err != nil {
		t.Fatal(err)
	}
	for i := range 2 {
		proposal, e := f.store.ProposeRefund(ctx, f.base.admin, c.ID, payments.RefundInput{RequestKey: uuid.NewString(), ReceiptID: history.Receipts[0].ID, Amount: "6.17", Terms: "Restore this exact half of the original reviewed funding."})
		if e != nil {
			t.Fatal(e)
		}
		paid, e := f.store.ApproveRefund(ctx, f.base.admin, proposal.ID, reviewedWalletRefund(t, f, proposal, "Approve the original cash and grant-lot restoration."))
		if e != nil || paid.WalletCredit == nil {
			t.Fatal(paid, e)
		}
		refund, e := f.store.ActivityEntry(ctx, f.base.buyer, "", paid.WalletCredit.EntryID, false)
		if e != nil || refund.Sources == nil || len(*refund.Sources) != 1 || (*refund.Sources)[0].GrantID != grants[i].ID || (*refund.Sources)[0].AmountMinor != "500" || refund.CashDelta != "117" {
			t.Fatal("refund did not restore recorded lot order", refund, e)
		}
		for j := range 2 {
			g, e := f.store.GrantReceipt(ctx, f.base.buyer, "", grants[j].ID, false)
			want := "0"
			if j <= i {
				want = "500"
			}
			if e != nil || g.RemainingMinor != want || !slices.Equal(g.Categories, inputs[j].Categories) {
				t.Fatal("grant restoration changed amount or restrictions", g, e)
			}
		}
	}
	wallet, err := f.store.Wallet(ctx, f.base.buyer)
	if err != nil || wallet.AvailableMinor != "234" || wallet.PromoAvailableMinor != "1000" || wallet.EligiblePromo["shop"] != "1000" || wallet.EligiblePromo["accounts"] != "500" || wallet.EligiblePromo["boosting"] != "500" {
		t.Fatal("full refund changed funding classes", wallet, err)
	}
	for _, listed := range wallet.Entries {
		if listed.Sources != nil {
			t.Fatal("list fetched detail allocations")
		}
	}
}

func TestWalletGrantPurchaseAndCashWithdrawalRace(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	owner := privacyOwner(t, f.base)
	if _, err := f.store.GrantWallet(ctx, owner, f.base.buyer.User.ID, payments.WalletGrantInput{RequestKey: uuid.NewString(), AmountMinor: "1000", Categories: []string{"shop"}, Reason: "Synthetic grant purchase and cash withdrawal concurrency."}); err != nil {
		t.Fatal(err)
	}
	if err := f.base.auth.service.SystemTransaction(ctx, func(tx *ent.Tx) error {
		return walletledger.Credit(ctx, tx, f.base.buyer.User.ID, "fixture", uuid.NewString(), "1200", f.base.buyer.User.CreatedAt)
	}); err != nil {
		t.Fatal(err)
	}
	policy := publishWalletPolicy(t, f)
	detail, _, _ := shopPaymentOrder(t, f)
	review, err := f.store.PreviewWalletFunding(ctx, f.base.buyer, detail.Order.ID, detail.Contract.ID)
	if err != nil || review.CashMinor != "234" || review.PromoMinor != "1000" {
		t.Fatal(review, err)
	}
	var group sync.WaitGroup
	var purchaseErr, withdrawErr error
	group.Go(func() {
		_, purchaseErr = f.store.Start(ctx, f.base.buyer, detail.Order.ID, payments.StartInput{Wallet: true, ContractID: detail.Contract.ID, PolicyID: policy, AcceptPolicy: true, FundingToken: review.FundingToken})
	})
	group.Go(func() {
		_, withdrawErr = f.store.RequestWithdrawal(ctx, f.base.buyer, payments.WalletWithdrawInput{RequestKey: uuid.NewString(), AmountMinor: "1000", SettingsVersion: 1, Currency: "usdtbsc", Network: "bsc", Address: "0x" + strings.Repeat("d", 40)})
	})
	group.Wait()
	wallet, err := f.store.Wallet(ctx, f.base.buyer)
	if err != nil {
		t.Fatal(err)
	}
	switch {
	case purchaseErr == nil:
		if !errors.Is(withdrawErr, walletledger.ErrInsufficient) || wallet.AvailableMinor != "966" || wallet.PromoAvailableMinor != "0" || wallet.HeldMinor != "0" {
			t.Fatal("purchase allowed overspending or promo withdrawal", wallet, withdrawErr)
		}
	case withdrawErr == nil:
		if !errors.Is(purchaseErr, payments.ErrFundingChanged) || wallet.AvailableMinor != "200" || wallet.PromoAvailableMinor != "1000" || wallet.HeldMinor != "1000" {
			t.Fatal("withdrawal allowed a stale purchase charge", wallet, purchaseErr)
		}
	default:
		t.Fatal("both concurrent operations failed", purchaseErr, withdrawErr)
	}
	count := 0
	for _, entry := range wallet.Entries {
		if entry.Kind == "purchase" || entry.Kind == "withdrawal_hold" {
			count++
		}
	}
	if count != 1 {
		t.Fatal("cash was allocated to both competing operations", count)
	}
}

func TestWalletBoosterWithdrawalSourceSelectsItsOwnPortal(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	_, booster := f.base.auth.staffLogin(t, "wallet-pro-route@example.test", identity.RoleBooster)
	_, _, booster = f.base.auth.enroll(t, booster)
	_, admin := f.base.auth.staffLogin(t, "wallet-pro-reviewer@example.test", identity.RoleAdmin)
	_, _, token, admin := f.base.auth.enrollToken(t, admin)
	seedReference := uuid.NewString()
	if err := f.base.auth.service.SystemTransaction(ctx, func(tx *ent.Tx) error {
		return walletledger.Credit(ctx, tx, booster.User.ID, "fixture", seedReference, "1000", booster.User.CreatedAt)
	}); err != nil {
		t.Fatal(err)
	}
	request, err := f.store.RequestBoosterWithdrawal(ctx, booster, payments.WalletWithdrawInput{RequestKey: uuid.NewString(), AmountMinor: "1000", SettingsVersion: 1, Currency: "usdtbsc", Network: "bsc", Address: "0x" + strings.Repeat("e", 40)})
	if err != nil {
		t.Fatal(err)
	}
	wallet, err := f.store.InspectWallet(ctx, admin, booster.User.ID)
	if err != nil {
		t.Fatal(err)
	}
	href := ""
	entryID := ""
	for _, entry := range wallet.Activity.Entries {
		if entry.Kind == "withdrawal_hold" {
			href = entry.Source.Href
			entryID = entry.ID
			// The booster asked for this hold: staff views must not call it staff-recorded.
			if entry.ActorID != booster.User.ID || entry.ActorStaff || entry.ActorName != "" {
				t.Fatal("wallet holder's own withdrawal hold shown as staff-recorded", entry)
			}
		}
	}
	link, err := url.Parse(href)
	if err != nil || link.Query().Get("portal") != "booster" || link.Query().Get("withdrawal") != request.ID {
		t.Fatal("booster withdrawal source selected wrong portal", href, err)
	}
	own, err := f.store.ActivityEntry(ctx, booster, "", entryID, false)
	if err != nil || own.Sources == nil || len(*own.Sources) != 0 || own.Source.Href != "/booster/wallet?withdrawal="+request.ID || own.ActorID != "" {
		t.Fatal("booster own receipt scope", own, err)
	}
	mux := http.NewServeMux()
	f.base.auth.service.Register(mux)
	f.store.Register(mux)
	get := func(path string) *httptest.ResponseRecorder {
		req := httptest.NewRequestWithContext(ctx, http.MethodGet, path, nil)
		req.AddCookie(&http.Cookie{Name: "bp-admin-session", Value: token, Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode})
		response := httptest.NewRecorder()
		mux.ServeHTTP(response, req)
		return response
	}
	if response := get("/api/v1/admin/finance/withdrawals?" + link.RawQuery); response.Code != http.StatusBadRequest {
		t.Fatal("reserved authentication portal selector accepted as a staff list filter", response.Code)
	}
	// The page's navigation state is distinct from the endpoint's person filter.
	query := url.Values{"person_portal": {link.Query().Get("portal")}, "withdrawal": {link.Query().Get("withdrawal")}}
	response := get("/api/v1/admin/finance/withdrawals?" + query.Encode())
	var selected struct {
		Withdrawals []payments.WalletWithdrawal `json:"withdrawals"`
	}
	if err = json.Unmarshal(response.Body.Bytes(), &selected); err != nil || response.Code != 200 || len(selected.Withdrawals) != 1 || selected.Withdrawals[0].ID != request.ID || selected.Withdrawals[0].Person == nil || selected.Withdrawals[0].Person.Portal != "booster" {
		t.Fatal("admin source link failed to recover booster withdrawal", response.Code, response.Body.String(), err)
	}
	// "Assigned to you" lists only the caller's claims and names the claimer.
	assigned := func() []payments.WalletWithdrawal {
		t.Helper()
		mine := get("/api/v1/admin/finance/withdrawals?person_portal=booster&assigned=me")
		var page struct {
			Withdrawals []payments.WalletWithdrawal `json:"withdrawals"`
		}
		if decodeErr := json.Unmarshal(mine.Body.Bytes(), &page); decodeErr != nil || mine.Code != http.StatusOK {
			t.Fatal("assigned withdrawal filter", mine.Code, mine.Body.String(), decodeErr)
		}
		return page.Withdrawals
	}
	if rows := assigned(); len(rows) != 0 {
		t.Fatal("unclaimed withdrawal listed as assigned to the reviewer", rows)
	}
	// A deep link names one request whatever the list filters (review round 2).
	response = get("/api/v1/admin/finance/withdrawals?person_portal=booster&assigned=me&withdrawal=" + request.ID)
	selected.Withdrawals = nil
	if err = json.Unmarshal(response.Body.Bytes(), &selected); err != nil || response.Code != http.StatusOK || len(selected.Withdrawals) != 1 || selected.Withdrawals[0].ID != request.ID {
		t.Fatal("deep link hidden by the assigned filter", response.Code, response.Body.String(), err)
	}
	// Only the claimer receives the receiving address (security review round 1).
	if selected.Withdrawals[0].Address != "" {
		t.Fatal("unclaimed withdrawal sent its receiving address to staff")
	}
	if response = get("/api/v1/admin/finance/withdrawals?assigned=someone"); response.Code != http.StatusUnprocessableEntity {
		t.Fatal("unknown assignment filter accepted", response.Code)
	}
	if _, err = f.base.auth.client.User.UpdateOneID(admin.User.ID).SetStaffAlias("  Synthetic   Reviewer ").Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err = f.store.DecideWithdrawal(ctx, admin, request.ID, payments.WalletDecision{}, true); err != nil {
		t.Fatal(err)
	}
	if rows := assigned(); len(rows) != 1 || rows[0].ID != request.ID || rows[0].ClaimedBy != admin.User.ID || rows[0].ClaimedByName != "Synthetic Reviewer" {
		t.Fatal("claimed withdrawal missing from assigned filter or claimer name", rows)
	}
	if rows := assigned(); rows[0].Address == "" {
		t.Fatal("claimer did not receive the receiving address")
	}
	for _, portal := range []string{"booster", "customer"} {
		response = get("/api/v1/admin/finance/wallet-activity?person_portal=" + portal)
		var activity payments.WalletActivity
		if err = json.Unmarshal(response.Body.Bytes(), &activity); err != nil || response.Code != http.StatusOK {
			t.Fatal("person portal filter changed administrative authority", response.Code, response.Body.String(), err)
		}
		if portal == "booster" && len(activity.Entries) != 2 || portal == "customer" && len(activity.Entries) != 0 {
			t.Fatal("person portal activity filter mixed customer and booster identities", activity)
		}
		wantReferences := map[string]string{"fixture": seedReference, "withdrawal_hold": request.ID}
		seen := map[string]bool{}
		for _, entry := range activity.Entries {
			if entry.Person == nil || entry.Person.Portal != portal || entry.Person.ID != booster.User.ID {
				t.Fatal("person portal activity filter disclosed another identity", entry)
			}
			want, ok := wantReferences[entry.Kind]
			if !ok || want != entry.ReferenceID || seen[entry.Kind] {
				t.Fatal("person portal activity filter changed original fixture sources", entry)
			}
			seen[entry.Kind] = true
		}
	}
}
