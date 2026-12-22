//go:build integration

package integration

import (
	"encoding/json"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/resale"
)

func TestWalletLegacyConsignmentConversionRequiresCurrentSellerSettlement(t *testing.T) {
	ctx := t.Context()
	f := resaleAgreementDB(t, "consignment", true, true)
	f.publish(t)
	purchase := f.reserve(t)
	payWalletOrderFixture(t, f.paymentFixture, purchase.Order.ID, purchase.Contract.ID)
	raw, err := json.Marshal(map[string]string{"offer_id": f.offer.ID})
	if err != nil {
		t.Fatal(err)
	}
	if err = f.store.SellerObligationHandler()(ctx, jobs.Job{Payload: raw}); err != nil {
		t.Fatal(err)
	}
	payouts, err := f.store.SellerPayouts(ctx, f.base.other, f.offer.SubmissionID, false)
	if err != nil || len(payouts) != 1 {
		t.Fatal(err)
	}
	original := payouts[0]
	now := time.Unix(f.base.auth.clock.Load(), 0)
	secret, err := f.resale.SubmitDeliverySecret(ctx, f.base.admin, purchase.Order.ID, resale.SecretInput{RequestKey: uuid.NewString(), Value: []byte("synthetic legacy consignment buyer handoff"), ExpiresAt: now.Add(72 * time.Hour)})
	if err != nil {
		t.Fatal(err)
	}
	delivery, err := f.resale.Delivery(ctx, f.base.admin, purchase.Order.ID, true)
	if err != nil {
		t.Fatal(err)
	}
	delivery, err = f.resale.ChangeDelivery(ctx, f.base.admin, purchase.Order.ID, "deliver", true, resale.DeliveryChange{Version: delivery.Version, SecretVersion: secret.Version, Instructions: "Follow the reviewed synthetic ownership checklist.", Accept: true})
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.resale.ChangeDelivery(ctx, f.base.buyer, purchase.Order.ID, "acknowledge", false, resale.DeliveryChange{Version: delivery.Version, Instructions: "I received and checked the complete ownership handoff.", Accept: true}); err != nil {
		t.Fatal(err)
	}
	record, err := f.store.OpenCase(ctx, f.base.buyer, purchase.Order.ID, false, payments.CaseInput{RequestKey: uuid.NewString(), Kind: "dispute", Note: "Review a partial buyer refund independently of seller liability."})
	if err != nil {
		t.Fatal(err)
	}
	record, err = f.store.ChangeCase(ctx, f.base.admin, record.ID, "decide", true, payments.CaseChange{Version: record.Version, Outcome: "retain", Note: "Retain the delivered account with a separately reviewed refund."})
	if err != nil {
		t.Fatal(err)
	}
	history, err := f.store.History(ctx, f.base.admin, purchase.Order.ID, true)
	if err != nil || len(history.Receipts) != 1 {
		t.Fatal(err)
	}
	refund, err := f.store.ProposeRefund(ctx, f.base.admin, record.ID, payments.RefundInput{RequestKey: uuid.NewString(), ReceiptID: history.Receipts[0].ID, Amount: "1.23", Terms: "Restore the independently approved buyer wallet refund."})
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.store.ApproveRefund(ctx, f.base.admin, refund.ID, reviewedWalletRefund(t, f.paymentFixture, refund, "Approve the exact buyer refund without deciding seller liability.")); err != nil {
		t.Fatal(err)
	}
	if _, err = f.store.ChangeCase(ctx, f.base.buyer, record.ID, "accept", false, payments.CaseChange{Version: record.Version, Note: "I accept the partial refund and retain this delivered account."}); err != nil {
		t.Fatal(err)
	}
	f.base.auth.clock.Add(int64(169 * time.Hour / time.Second))
	now = time.Unix(f.base.auth.clock.Load(), 0)
	for _, p := range []*identity.Principal{f.base.admin, f.base.buyer, f.base.other} {
		if _, err = f.base.auth.client.AuthSession.UpdateOneID(p.Session.ID).SetAuthenticatedAt(now).SetMfaVerifiedAt(now).SetLastSeenAt(now).SetExpiresAt(now.Add(8 * time.Hour)).Save(ctx); err != nil {
			t.Fatal(err)
		}
	}
	f.base.admin = f.base.auth.principalFromSession(t, f.base.admin)
	f.base.buyer = f.base.auth.principalFromSession(t, f.base.buyer)
	f.base.other = f.base.auth.principalFromSession(t, f.base.other)
	quoted, err := f.store.ProposeConversion(ctx, f.base.admin, original.ID, payments.ConversionProposal{Version: original.Version, AmountMinor: "1050", Terms: "Offer exactly USD 10.50 for the original agreed asset obligation."})
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.store.ApproveSellerPayout(ctx, f.base.admin, quoted.ID, payments.TransferChange{Version: quoted.Version, Reason: "Unaccepted valuation must never release proceeds."}); err == nil {
		t.Fatal("unaccepted conversion released funds")
	}
	accepted, err := f.store.AcceptConversion(ctx, f.base.other, quoted.ID, payments.ConversionAcceptance{Version: quoted.Version, QuoteVersion: quoted.WalletConversion.Version, AmountMinor: "1050", Accept: true})
	if err != nil || accepted.SellerSettlement == nil || !accepted.SellerSettlement.Required {
		t.Fatal("accepted conversion bypassed refund settlement", accepted, err)
	}
	if _, err = f.store.ApproveSellerPayout(ctx, f.base.admin, accepted.ID, payments.TransferChange{Version: accepted.Version, Reason: "Converted seller proceeds still require separate settlement."}); err == nil {
		t.Fatal("converted consignment released without review")
	}
	review, err := f.store.SellerSettlement(ctx, f.base.admin, accepted.ID)
	if err != nil || review.OriginalMinor != "1050" || review.RefundedMinor != "123" {
		t.Fatal("review guessed original crypto conversion", review, err)
	}
	settled, err := f.store.DecideSellerSettlement(ctx, f.base.admin, accepted.ID, payments.SellerSettlementInput{RequestKey: uuid.NewString(), ReviewToken: review.ReviewToken, Decision: "reduce", PayableMinor: "500", Reason: "Review the accepted USD liability separately from buyer remedy.", Basis: "Separately accepted seller agreement supports the reviewed settlement.", Evidence: "Synthetic private handoff and support evidence reviewed by staff.", SellerResponse: "Seller accepted the separately documented reviewed payable."})
	if err != nil {
		t.Fatal(err)
	}
	payouts, err = f.store.SellerPayouts(ctx, f.base.other, f.offer.SubmissionID, false)
	if err != nil || len(payouts) != 1 {
		t.Fatal(err)
	}
	paid, err := f.store.ApproveSellerPayout(ctx, f.base.admin, accepted.ID, payments.TransferChange{Version: payouts[0].Version, Reason: "Release only the exact reviewed accepted-conversion payable.", SettlementID: settled.DecisionID, PayableMinor: "500"})
	if err != nil || paid.Amount != original.Amount || paid.Currency != original.Currency || paid.Network != original.Network || paid.WalletConversion.AmountMinor != "1050" || paid.WalletCredit == nil || paid.WalletCredit.AmountMinor != "500" {
		t.Fatal("conversion bypassed reviewed amount or overwrote accepted obligation", paid, err)
	}
	wallet, err := f.store.Wallet(ctx, f.base.other)
	if err != nil || wallet.AvailableMinor != "500" {
		t.Fatal("legacy seller received incorrect cash", wallet, err)
	}
	if len(wallet.Entries) != 1 || wallet.Entries[0].Source.Kind != "seller_offer" || wallet.Entries[0].Source.ID != f.offer.ID || wallet.Entries[0].Source.Href != "/sell/"+f.offer.SubmissionID || wallet.Entries[0].ActorID != "" || wallet.Entries[0].Reason != "" {
		t.Fatal("legacy credit lost its owned sale link or exposed staff attribution", wallet.Entries)
	}
	staffWallet, err := f.store.InspectWallet(ctx, f.base.admin, f.base.other.User.ID)
	if err != nil || len(staffWallet.Activity.Entries) != 1 || staffWallet.Activity.Entries[0].ActorID != f.base.admin.User.ID || !staffWallet.Activity.Entries[0].ActorStaff || staffWallet.Activity.Entries[0].Reason != "Release only the exact reviewed accepted-conversion payable." {
		t.Fatal("legacy seller credit lost immutable staff decision", staffWallet, err)
	}
}
