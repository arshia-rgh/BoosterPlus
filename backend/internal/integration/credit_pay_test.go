//go:build integration

package integration

import (
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	workapi "github.com/arshia-rgh/BoosterPlus/backend/internal/fulfillment"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/resale"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

// recordCreditPurchase posts the wallet purchase of an order that the fixture
// settled synthetically, using real grant and cash sources.
func recordCreditPurchase(t *testing.T, f *fulfillmentFixture, orderID string, credit, cash string) {
	t.Helper()
	ctx, user, now := t.Context(), f.buyer.User.ID, time.Unix(f.auth.clock.Load(), 0)
	if err := f.auth.service.SystemTransaction(ctx, func(tx *ent.Tx) error {
		if credit != "0" {
			grant := uuid.NewString()
			if _, err := tx.ExecContext(ctx, "INSERT INTO wallet_grants(id,user_id,request_key,request_hash,owner_id,amount_minor,category_mask,reason,customer_message,created_at) VALUES (?,?,?,'',?,?,4,'Synthetic grant','Synthetic grant',?)", grant, user, uuid.NewString(), f.admin.User.ID, credit, now); err != nil {
				return err
			}
			if err := walletledger.Grant(ctx, tx, user, grant, credit, walletledger.Metadata{}, now); err != nil {
				return err
			}
		}
		if cash != "0" {
			if err := walletledger.Credit(ctx, tx, user, "topup", uuid.NewString(), cash, now); err != nil {
				return err
			}
		}
		plan, err := walletledger.Plan(ctx, tx, user, "boosting", "1000")
		if err != nil {
			return err
		}
		return walletledger.Pay(ctx, tx, user, orderID, plan, walletledger.Metadata{}, now)
	}); err != nil {
		t.Fatal(err)
	}
}

// assertNoCreditShown checks that a payload for a booster or seller carries
// neither the funding split nor the owner's reason.
func assertNoCreditShown(t *testing.T, value any, reason string) {
	t.Helper()
	raw, err := json.Marshal(value)
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(raw), "credit_funding") || strings.Contains(string(raw), reason) {
		t.Fatal("funding or the owner's reason left the staff boundary", string(raw))
	}
}

// assertOwnerTurn checks the staff filter for work that waits for the owner.
func assertOwnerTurn(t *testing.T, f *fulfillmentFixture, want int) {
	t.Helper()
	list, err := f.work.EarningsList(t.Context(), f.admin, true, "owner", "", "", "")
	if err != nil || len(list.Earnings) != want || list.Next != "" {
		t.Fatal("wrong owner's turn list", want, list, err)
	}
	assertBoosterOwnerPay(t, f)
	f.auth.alerts.waiting(t, "pay", want)
}

func TestBoosterPayForCreditOrderNeedsOwner(t *testing.T) {
	for name, paid := range map[string][2]string{"fully": {"1000", "0"}, "partly": {"400", "600"}, "cash": {"0", "1000"}} {
		t.Run(name, func(t *testing.T) {
			f := fulfillmentDB(t)
			ctx := t.Context()
			v := completedPayWork(t, f)
			recordCreditPurchase(t, f, v.OrderID, paid[0], paid[1])
			pay, err := f.work.Earnings(ctx, f.admin, v.EarningsID, true)
			if err != nil {
				t.Fatal(err)
			}
			const reason = "Owner checked the synthetic promotion order"
			input := workapi.PayDecision{Version: pay.Version, AgreementID: pay.Agreement.ID, Reason: reason}
			if name == "cash" {
				if pay.CreditFunding != nil {
					t.Fatal("a cash order shows credit", pay.CreditFunding)
				}
				assertOwnerTurn(t, f, 0)
				if pay, err = f.work.ReleasePay(ctx, f.admin, pay.ID, input); err != nil || pay.Released == nil || boosterCash(t, f, f.booster.User.ID) != 1000 {
					t.Fatal("an administrator could not pay a cash order", pay, err)
				}
				return
			}
			if got := pay.CreditFunding; got == nil || got.CreditMinor != paid[0] || got.CashMinor != paid[1] || got.TotalMinor != "1000" || got.Approval != nil {
				t.Fatal("wrong funding split", got)
			}
			if _, err = f.work.ReleasePay(ctx, f.admin, pay.ID, input); !errors.Is(err, identity.ErrForbidden) || boosterCash(t, f, f.booster.User.ID) != 0 {
				t.Fatal("an administrator turned granted credit into cash", err)
			}
			own, err := f.work.Earnings(ctx, f.booster, pay.ID, false)
			if err != nil {
				t.Fatal(err)
			}
			assertNoCreditShown(t, own, reason)
			if _, err = f.work.EarningsList(ctx, f.booster, false, "owner", "", "", ""); !errors.Is(err, workapi.ErrInvalid) {
				t.Fatal("a booster can filter by the owner's turn", err)
			}
			assertOwnerTurn(t, f, 1)
			// A full page of older, unfinished credit work must not hide it.
			for n := range 51 {
				if _, err = f.auth.client.ExecContext(ctx, "INSERT INTO booster_pay_assignments(id,order_id,fulfillment_id,booster_id,current_agreement_id,created_at,updated_at) SELECT ?,order_id,fulfillment_id,booster_id,current_agreement_id,created_at - INTERVAL ? SECOND,updated_at FROM booster_pay_assignments WHERE id=?", fmt.Sprintf("unfinished-%d", n), n+1, pay.ID); err != nil {
					t.Fatal(err)
				}
			}
			assertOwnerTurn(t, f, 1)
			if _, err = f.auth.client.ExecContext(ctx, "DELETE FROM booster_pay_assignments WHERE id LIKE 'unfinished-%'"); err != nil {
				t.Fatal(err)
			}
			owner := privacyOwner(t, f.orderFixture)
			for range 2 {
				if pay, err = f.work.ReleasePay(ctx, owner, pay.ID, input); err != nil || pay.Released == nil || boosterCash(t, f, f.booster.User.ID) != 1000 {
					t.Fatal("the owner's approval did not pay exactly once", pay, err)
				}
			}
			assertOwnerTurn(t, f, 0)
			if got := pay.CreditFunding.Approval; got == nil || got.Reason != reason || got.At.IsZero() {
				t.Fatal("the owner's approval is not on record", got)
			}
			// The record keeps the role of that day.
			if _, err = f.auth.client.ExecContext(ctx, "UPDATE users SET role='administrator' WHERE id=?", owner.User.ID); err != nil {
				t.Fatal(err)
			}
			if pay, err = f.work.Earnings(ctx, f.admin, pay.ID, true); err != nil || pay.CreditFunding.Approval == nil {
				t.Fatal("a later role change removed the owner's approval", pay, err)
			}
			if own, err = f.work.Earnings(ctx, f.booster, pay.ID, false); err != nil || own.Released == nil {
				t.Fatal(own, err)
			}
			assertNoCreditShown(t, own, reason)
			list, err := f.work.EarningsList(ctx, f.booster, false, "", "", "", "")
			if err != nil || len(list.Earnings) != 1 {
				t.Fatal(list, err)
			}
			assertNoCreditShown(t, list, reason)
		})
	}
}

// The final pay an administrator sets after a refund is saved, but a credit
// order's payout still waits for the owner, also when the request is repeated.
func TestBoosterFinalPayForCreditOrderWaitsForOwner(t *testing.T) {
	f := fulfillmentDB(t)
	ctx := t.Context()
	v := completedPayWork(t, f)
	recordCreditPurchase(t, f, v.OrderID, "400", "600")
	now := time.Unix(f.auth.clock.Load(), 0)
	refund, err := f.auth.client.MoneyTransfer.Create().SetKind("refund").SetRequestHash(uuid.NewString()).SetOrderID(v.OrderID).SetReceiptID("").SetCaseID("").SetUserID(f.buyer.User.ID).SetAccount("wallet").SetCurrency("USD").SetNetwork("wallet").SetAmount("1.00").SetTerms("Synthetic refund still processing").SetRecipient(map[string]any{}).SetState("processing").SetCreatedAt(now).SetUpdatedAt(now).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	pay, err := f.work.Earnings(ctx, f.admin, v.EarningsID, true)
	if err != nil {
		t.Fatal(err)
	}
	final := func(net string) workapi.PayFinal {
		return workapi.PayFinal{Version: pay.Version, AgreementID: pay.Agreement.ID, RefundsDigest: pay.RefundsDigest, RequestKey: uuid.NewString(), NetMinor: net, Reason: "Part of the work was refunded to the customer", Release: true}
	}
	input := final("600")
	if _, err = f.work.FinalPay(ctx, f.admin, pay.ID, input); err != nil {
		t.Fatal(err)
	}
	assertOwnerTurn(t, f, 0)
	if _, err = refund.Update().SetState("confirmed").Save(ctx); err != nil {
		t.Fatal(err)
	}
	assertOwnerTurn(t, f, 1)
	for range 2 {
		if pay, err = f.work.FinalPay(ctx, f.admin, pay.ID, input); err != nil || !pay.Final || !pay.ReleaseEligible || pay.Released != nil || boosterCash(t, f, f.booster.User.ID) != 0 {
			t.Fatal("a finished refund paid a credit order without the owner", pay, err)
		}
	}
	// The same decision, now that no refund is pending, still only saves the amount.
	if pay, err = f.work.FinalPay(ctx, f.admin, pay.ID, final("500")); err != nil || pay.Agreement.NetMinor != "500" || pay.Released != nil || boosterCash(t, f, f.booster.User.ID) != 0 {
		t.Fatal("final pay reached the wallet without the owner", pay, err)
	}
	approve := workapi.PayDecision{Version: pay.Version, AgreementID: pay.Agreement.ID, Reason: "Owner approves the synthetic final pay"}
	if _, err = f.work.ReleasePay(ctx, f.admin, pay.ID, approve); !errors.Is(err, identity.ErrForbidden) {
		t.Fatal("an administrator released the final pay", err)
	}
	// Another refund: the same amount is a new decision. An approval opened for
	// the earlier one pays nothing, although the amount is equal.
	if _, err = f.auth.client.MoneyTransfer.Create().SetKind("refund").SetRequestHash(uuid.NewString()).SetOrderID(v.OrderID).SetReceiptID("").SetCaseID("").SetUserID(f.buyer.User.ID).SetAccount("wallet").SetCurrency("USD").SetNetwork("wallet").SetAmount("1.00").SetTerms("Another synthetic refund").SetRecipient(map[string]any{}).SetState("confirmed").SetCreatedAt(now).SetUpdatedAt(now).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if pay, err = f.work.Earnings(ctx, f.admin, pay.ID, true); err != nil || !pay.SettlementRequired {
		t.Fatal("another refund did not reopen the final pay", pay, err)
	}
	if pay, err = f.work.FinalPay(ctx, f.admin, pay.ID, final("500")); err != nil || pay.Agreement.NetMinor != "500" || !pay.ReleaseEligible || pay.Released != nil {
		t.Fatal("the same amount was not a new decision", pay, err)
	}
	earlier := privacyOwner(t, f.orderFixture)
	if _, err = f.work.ReleasePay(ctx, earlier, pay.ID, approve); !errors.Is(err, workapi.ErrPayChanged) || boosterCash(t, f, f.booster.User.ID) != 0 {
		t.Fatal("an approval of the earlier decision paid the new one", err)
	}
	approve.Version, approve.AgreementID = pay.Version, pay.Agreement.ID
	if _, err = f.auth.client.User.UpdateOneID(f.admin.User.ID).SetRole(identity.RoleAdmin).Save(ctx); err != nil {
		t.Fatal(err)
	}
	// An administrator changes the amount while the owner looks at the old one.
	if pay, err = f.work.FinalPay(ctx, f.admin, pay.ID, final("450")); err != nil || pay.Agreement.NetMinor != "450" || pay.Released != nil {
		t.Fatal(pay, err)
	}
	// The fixture has one staff account, so it becomes the owner only now.
	owner := privacyOwner(t, f.orderFixture)
	if _, err = f.work.ReleasePay(ctx, owner, pay.ID, approve); !errors.Is(err, workapi.ErrPayChanged) || boosterCash(t, f, f.booster.User.ID) != 0 {
		t.Fatal("an approval of the old amount paid the new one", err)
	}
	approve.Version, approve.AgreementID = pay.Version, pay.Agreement.ID
	for range 2 {
		if pay, err = f.work.ReleasePay(ctx, owner, pay.ID, approve); err != nil || pay.Released == nil || boosterCash(t, f, f.booster.User.ID) != 450 {
			t.Fatal("the owner's approval did not pay the final amount once", pay, err)
		}
	}
}

// Zero final pay moves no cash, so an administrator may still close it.
func TestBoosterZeroFinalPayForCreditOrderNeedsNoOwner(t *testing.T) {
	f := fulfillmentDB(t)
	ctx := t.Context()
	v := completedPayWork(t, f)
	recordCreditPurchase(t, f, v.OrderID, "1000", "0")
	now := time.Unix(f.auth.clock.Load(), 0)
	if _, err := f.auth.client.MoneyTransfer.Create().SetKind("refund").SetRequestHash(uuid.NewString()).SetOrderID(v.OrderID).SetReceiptID("").SetCaseID("").SetUserID(f.buyer.User.ID).SetAccount("wallet").SetCurrency("USD").SetNetwork("wallet").SetAmount("1.00").SetTerms("Synthetic confirmed refund").SetRecipient(map[string]any{}).SetState("confirmed").SetCreatedAt(now).SetUpdatedAt(now).Save(ctx); err != nil {
		t.Fatal(err)
	}
	pay, err := f.work.Earnings(ctx, f.admin, v.EarningsID, true)
	if err != nil {
		t.Fatal(err)
	}
	pay, err = f.work.FinalPay(ctx, f.admin, pay.ID, workapi.PayFinal{Version: pay.Version, AgreementID: pay.Agreement.ID, RefundsDigest: pay.RefundsDigest, RequestKey: uuid.NewString(), NetMinor: "0", Reason: "The work was refunded in full to the customer", Release: true})
	if err != nil || pay.Released == nil || pay.Released.NetMinor != "0" || boosterCash(t, f, f.booster.User.ID) != 0 {
		t.Fatal("zero final pay did not close", pay, err)
	}
}

func TestSellerProceedsForCreditOrderNeedOwner(t *testing.T) {
	for _, test := range []struct {
		name, credit, cash string
		legacy             bool
	}{
		{"fully", "1234", "0", false}, {"partly", "400", "834", false}, {"cash", "0", "1234", false}, {"converted old payout", "400", "834", true}, {"reduced after a refund", "400", "834", false},
	} {
		t.Run(test.name, func(t *testing.T) {
			ctx := t.Context()
			f := resaleAgreementDB(t, "consignment", true, test.legacy)
			f.publish(t)
			purchase := f.reserve(t)
			if test.credit != "0" {
				if _, err := f.store.GrantWallet(ctx, f.base.admin, f.base.buyer.User.ID, payments.WalletGrantInput{RequestKey: uuid.NewString(), AmountMinor: test.credit, Categories: []string{"accounts"}, Reason: "Audited synthetic promotion.", CustomerMessage: "Synthetic promotion"}); err != nil {
					t.Fatal(err)
				}
			}
			payWalletOrderFixture(t, f.paymentFixture, purchase.Order.ID, purchase.Contract.ID)
			raw, err := json.Marshal(map[string]string{"offer_id": f.offer.ID})
			if err != nil {
				t.Fatal(err)
			}
			if err = f.store.SellerObligationHandler()(ctx, jobs.Job{Payload: raw}); err != nil {
				t.Fatal(err)
			}
			now := time.Unix(f.base.auth.clock.Load(), 0)
			secret, err := f.resale.SubmitDeliverySecret(ctx, f.base.admin, purchase.Order.ID, resale.SecretInput{RequestKey: uuid.NewString(), Value: []byte("synthetic credit order handoff"), ExpiresAt: now.Add(72 * time.Hour)})
			if err != nil {
				t.Fatal(err)
			}
			delivery, err := f.resale.Delivery(ctx, f.base.admin, purchase.Order.ID, true)
			if err != nil {
				t.Fatal(err)
			}
			delivery, err = f.resale.ChangeDelivery(ctx, f.base.admin, purchase.Order.ID, "deliver", true, resale.DeliveryChange{Version: delivery.Version, SecretVersion: secret.Version, Instructions: "Follow the synthetic ownership handoff checklist.", Accept: true})
			if err != nil {
				t.Fatal(err)
			}
			if _, err = f.resale.ChangeDelivery(ctx, f.base.buyer, purchase.Order.ID, "acknowledge", false, resale.DeliveryChange{Version: delivery.Version, Instructions: "I received and tested the complete ownership handoff.", Accept: true}); err != nil {
				t.Fatal(err)
			}
			assertSellerOwnerPay(t, f, walletledger.OwnerPay{})
			f.base.auth.clock.Add(int64(169 * time.Hour / time.Second))
			now = time.Unix(f.base.auth.clock.Load(), 0)
			for _, p := range []*identity.Principal{f.base.admin, f.base.other} {
				if _, err = f.base.auth.client.AuthSession.UpdateOneID(p.Session.ID).SetAuthenticatedAt(now).SetMfaVerifiedAt(now).SetLastSeenAt(now).SetExpiresAt(now.Add(8 * time.Hour)).Save(ctx); err != nil {
					t.Fatal(err)
				}
			}
			seller := f.base.auth.principalFromSession(t, f.base.other)
			as := func(role string) *identity.Principal {
				t.Helper()
				user, e := f.base.auth.client.User.UpdateOneID(f.base.admin.User.ID).SetRole(role).Save(ctx)
				if e != nil {
					t.Fatal(e)
				}
				return &identity.Principal{User: user, Session: f.base.admin.Session}
			}
			admin, net := as(identity.RoleAdmin), "1057"
			read := func(p *identity.Principal, staff bool) payments.TransferView {
				t.Helper()
				rows, e := f.store.SellerPayouts(ctx, p, f.offer.SubmissionID, staff)
				if e != nil || len(rows) != 1 {
					t.Fatal(rows, e)
				}
				return rows[0]
			}
			settlement := ""
			if test.name == "reduced after a refund" {
				net = "500"
				if _, err = f.base.auth.client.MoneyTransfer.Create().SetKind("refund").SetRequestHash(uuid.NewString()).SetOrderID(purchase.Order.ID).SetReceiptID("").SetCaseID("").SetUserID(f.base.buyer.User.ID).SetAccount("wallet").SetCurrency("USD").SetNetwork("wallet").SetAmount("1.00").SetTerms("Synthetic refund").SetRecipient(map[string]any{}).SetState("confirmed").SetCreatedAt(now).SetUpdatedAt(now).Save(ctx); err != nil {
					t.Fatal(err)
				}
				f.base.auth.alerts.waiting(t, "pay", 0) // Staff must review the amount first.
				review, e := f.store.SellerSettlement(ctx, admin, read(admin, true).ID)
				if e != nil {
					t.Fatal(e)
				}
				review, e = f.store.DecideSellerSettlement(ctx, admin, review.TransferID, payments.SellerSettlementInput{RequestKey: uuid.NewString(), ReviewToken: review.ReviewToken, Decision: "reduce", PayableMinor: net, Reason: "Synthetic reviewed reduction.", Basis: "Synthetic seller agreement.", Evidence: "Synthetic support evidence.", SellerResponse: "Synthetic seller consent."})
				if e != nil {
					t.Fatal(e)
				}
				settlement = review.DecisionID
			}
			if test.legacy {
				net = "1050"
				assertSellerOwnerPay(t, f, walletledger.OwnerPay{})
				f.base.auth.alerts.waiting(t, "pay", 0) // The seller has not accepted a USD amount.
				quoted, e := f.store.ProposeConversion(ctx, admin, read(admin, true).ID, payments.ConversionProposal{Version: read(admin, true).Version, AmountMinor: net, Terms: "Offer exactly USD 10.50 for the original agreed asset obligation."})
				if e != nil {
					t.Fatal(e)
				}
				if _, e = f.store.AcceptConversion(ctx, seller, quoted.ID, payments.ConversionAcceptance{Version: quoted.Version, QuoteVersion: quoted.WalletConversion.Version, AmountMinor: net, Accept: true}); e != nil {
					t.Fatal(e)
				}
			}
			const reason = "Owner checked the synthetic seller proceeds"
			view := read(admin, true)
			input := payments.TransferChange{Version: view.Version, Reason: reason}
			if settlement != "" {
				input.SettlementID, input.PayableMinor = settlement, net
			}
			sellerCash := func() string {
				t.Helper()
				wallet, e := f.store.Wallet(ctx, seller)
				if e != nil {
					t.Fatal(e)
				}
				return wallet.AvailableMinor
			}
			cents, err := strconv.ParseInt(net, 10, 64)
			if err != nil {
				t.Fatal(err)
			}
			waiting := walletledger.OwnerPay{Count: 1, Minor: cents}
			if test.credit == "0" {
				assertSellerOwnerPay(t, f, walletledger.OwnerPay{})
				if view.CreditFunding != nil {
					t.Fatal("a cash sale shows credit", view.CreditFunding)
				}
				if _, err = f.store.ApproveSellerPayout(ctx, admin, view.ID, input); err != nil || sellerCash() != net {
					t.Fatal("an administrator could not pay a cash sale", err)
				}
				return
			}
			if got := view.CreditFunding; got == nil || got.CreditMinor != test.credit || got.CashMinor != test.cash || got.TotalMinor != "1234" || got.Approval != nil {
				t.Fatal("wrong funding split", got)
			}
			if _, err = f.store.ApproveSellerPayout(ctx, admin, view.ID, input); !errors.Is(err, identity.ErrForbidden) || sellerCash() != "0" {
				t.Fatal("an administrator turned granted credit into cash", err)
			}
			assertSellerOwnerPay(t, f, waiting)
			assertNoCreditShown(t, read(seller, false), reason)
			alert := f.base.auth.alerts.waiting(t, "pay", 1)[0]
			if alert.Title != "Needs you: approve pay, USD "+net[:len(net)-2]+"."+net[len(net)-2:] || alert.Lines[0] != "Seller pay, Synthetic game, account" {
				t.Fatalf("%+v", alert)
			}
			owner := as(identity.RoleOwner)
			// Every change of the amount raises the record's version.
			if _, err = f.base.auth.client.MoneyTransfer.UpdateOneID(view.ID).AddVersion(1).Save(ctx); err != nil {
				t.Fatal(err)
			}
			if _, err = f.store.ApproveSellerPayout(ctx, owner, view.ID, input); !errors.Is(err, payments.ErrConflict) || sellerCash() != "0" {
				t.Fatal("an approval of an older payout paid", err)
			}
			input.Version++
			paid, err := f.store.ApproveSellerPayout(ctx, owner, view.ID, input)
			if err != nil || sellerCash() != net || paid.CreditFunding == nil || paid.CreditFunding.Approval == nil || paid.CreditFunding.Approval.Reason != reason {
				t.Fatal("the owner's approval did not pay the seller", paid, err)
			}
			assertSellerOwnerPay(t, f, walletledger.OwnerPay{})
			f.base.auth.alerts.waiting(t, "pay", 0)
			if _, err = f.store.ApproveSellerPayout(ctx, owner, view.ID, input); err == nil || sellerCash() != net {
				t.Fatal("a repeated approval paid twice", err)
			}
			assertNoCreditShown(t, read(seller, false), reason)
		})
	}
}

// A cash order's final pay that waits for one refund and then meets another:
// staff decide again, also for the same amount, and it is paid once.
func TestBoosterFinalPayForCashOrderIsSetAgainAfterAnotherRefund(t *testing.T) {
	f := fulfillmentDB(t)
	ctx := t.Context()
	v := completedPayWork(t, f)
	refund := func(state string) *ent.MoneyTransfer {
		t.Helper()
		now := time.Unix(f.auth.clock.Load(), 0)
		row, err := f.auth.client.MoneyTransfer.Create().SetKind("refund").SetRequestHash(uuid.NewString()).SetOrderID(v.OrderID).SetReceiptID("").SetCaseID("").SetUserID(f.buyer.User.ID).SetAccount("wallet").SetCurrency("USD").SetNetwork("wallet").SetAmount("1.00").SetTerms("Synthetic refund").SetRecipient(map[string]any{}).SetState(state).SetCreatedAt(now).SetUpdatedAt(now).Save(ctx)
		if err != nil {
			t.Fatal(err)
		}
		return row
	}
	set := func(pay workapi.EarningsView) workapi.EarningsView {
		t.Helper()
		out, err := f.work.FinalPay(ctx, f.admin, pay.ID, workapi.PayFinal{Version: pay.Version, AgreementID: pay.Agreement.ID, RefundsDigest: pay.RefundsDigest, RequestKey: uuid.NewString(), NetMinor: "600", Reason: "Part of the work was refunded to the customer", Release: true})
		if err != nil {
			t.Fatal(err)
		}
		return out
	}
	if _, err := f.auth.client.User.UpdateOneID(f.admin.User.ID).SetDisplayName("Sample staff").Save(ctx); err != nil {
		t.Fatal(err)
	}
	first := refund("processing")
	pay, err := f.work.Earnings(ctx, f.admin, v.EarningsID, true)
	if err != nil {
		t.Fatal(err)
	}
	if pay = set(pay); pay.CreditFunding != nil || pay.Released != nil || pay.FinalRefundAt != nil {
		t.Fatal("wrong start", pay)
	}
	f.auth.clock.Add(60)
	if _, err = first.Update().SetState("confirmed").Save(ctx); err != nil {
		t.Fatal(err)
	}
	refund("confirmed")
	if pay, err = f.work.Earnings(ctx, f.admin, pay.ID, true); err != nil || !pay.Final || !pay.SettlementRequired || pay.ReleaseEligible {
		t.Fatal("another refund did not reopen the final pay", pay, err)
	}
	if pay.FinalRefundAt == nil {
		t.Fatal("staff do not see when the other refund came")
	}
	f.auth.clock.Add(60)
	if _, err = f.work.ReleasePay(ctx, f.admin, pay.ID, workapi.PayDecision{Version: pay.Version, AgreementID: pay.Agreement.ID, Reason: "Pay the amount from before the refund"}); !errors.Is(err, workapi.ErrPayChanged) || boosterCash(t, f, f.booster.User.ID) != 0 {
		t.Fatal("the outdated final pay was paid", err)
	}
	if pay = set(pay); pay.Released == nil || boosterCash(t, f, f.booster.User.ID) != 600 {
		t.Fatal("the second decision did not pay once", pay)
	}
	// Staff see each decision with its reason and author; the booster does not.
	finals := func(p *identity.Principal, admin bool) (out []workapi.PayFinalChange) {
		t.Helper()
		seen, err := f.work.Earnings(ctx, p, pay.ID, admin)
		if err != nil || seen.FinalRefundAt != nil {
			t.Fatal(seen, err)
		}
		for _, event := range seen.History {
			if event.Final != nil {
				out = append(out, *event.Final)
			}
		}
		return out
	}
	staff := finals(f.admin, true)
	if len(staff) != 2 || staff[0].FromMinor != "600" || staff[0].RefundAt == nil || staff[0].Name != "Sample staff" || staff[1].FromMinor != "" || staff[1].RefundAt != nil || staff[1].NetMinor != "600" || staff[1].Reason != "Part of the work was refunded to the customer" {
		t.Fatal("wrong final pay events", staff)
	}
	if got := finals(f.booster, false); len(got) != 0 {
		t.Fatal("staff details of the final pay reached the booster", got)
	}
}

// A refund that staff cancel after the final pay was set also ends that
// decision; staff can still set the pay again, so the booster can be paid.
func TestBoosterFinalPayIsSetAgainAfterCancelledRefund(t *testing.T) {
	f := fulfillmentDB(t)
	ctx := t.Context()
	v := completedPayWork(t, f)
	recordCreditPurchase(t, f, v.OrderID, "400", "600")
	now := time.Unix(f.auth.clock.Load(), 0)
	refund, err := f.auth.client.MoneyTransfer.Create().SetKind("refund").SetRequestHash(uuid.NewString()).SetOrderID(v.OrderID).SetReceiptID("").SetCaseID("").SetUserID(f.buyer.User.ID).SetAccount("wallet").SetCurrency("USD").SetNetwork("wallet").SetAmount("1.00").SetTerms("Synthetic proposed refund").SetRecipient(map[string]any{}).SetState("processing").SetCreatedAt(now).SetUpdatedAt(now).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	pay, err := f.work.Earnings(ctx, f.admin, v.EarningsID, true)
	if err != nil {
		t.Fatal(err)
	}
	set := func(net string) {
		t.Helper()
		if pay, err = f.work.FinalPay(ctx, f.admin, pay.ID, workapi.PayFinal{Version: pay.Version, AgreementID: pay.Agreement.ID, RefundsDigest: pay.RefundsDigest, RequestKey: uuid.NewString(), NetMinor: net, Reason: "Part of the work was refunded to the customer", Release: true}); err != nil || pay.Released != nil {
			t.Fatal(pay, err)
		}
	}
	set("600")
	if _, err = refund.Update().SetState("cancelled").Save(ctx); err != nil {
		t.Fatal(err)
	}
	if pay, err = f.work.Earnings(ctx, f.admin, pay.ID, true); err != nil || !pay.SettlementRequired || pay.FinalRefundAt != nil {
		t.Fatal("a cancelled refund did not reopen the final pay", pay, err)
	}
	set("600")
	// With no refund left, an unpaid final pay can still be changed.
	set("500")
	if pay, err = f.work.ReleasePay(ctx, privacyOwner(t, f.orderFixture), pay.ID, workapi.PayDecision{Version: pay.Version, AgreementID: pay.Agreement.ID, Reason: "Owner approves the synthetic final pay"}); err != nil || pay.Released == nil || boosterCash(t, f, f.booster.User.ID) != 500 {
		t.Fatal("the pay set after a cancelled refund was not paid", pay, err)
	}
}
