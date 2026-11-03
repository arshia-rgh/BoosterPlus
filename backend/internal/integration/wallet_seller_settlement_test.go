//go:build integration

package integration

import (
	"encoding/json"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/privacy"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/resale"
)

func TestWalletSellerSettlementIsSeparateVersionedAndNeverRewritesAcceptedNet(t *testing.T) {
	for _, decision := range []string{"reduce", "cancel"} {
		t.Run(decision, func(t *testing.T) {
			ctx := t.Context()
			f := resaleAgreementDB(t, "consignment", true, false)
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
			secret, err := f.resale.SubmitDeliverySecret(ctx, f.base.admin, purchase.Order.ID, resale.SecretInput{RequestKey: uuid.NewString(), Value: []byte("synthetic buyer-specific ownership handoff"), ExpiresAt: now.Add(72 * time.Hour)})
			if err != nil {
				t.Fatal(err)
			}
			delivery, err := f.resale.Delivery(ctx, f.base.admin, purchase.Order.ID, true)
			if err != nil {
				t.Fatal(err)
			}
			delivery, err = f.resale.ChangeDelivery(ctx, f.base.admin, purchase.Order.ID, "deliver", true, resale.DeliveryChange{Version: delivery.Version, SecretVersion: secret.Version, Instructions: "Follow the synthetic ownership handoff checklist.", Accept: true})
			if err != nil || delivery.DisputeUntil != nil {
				t.Fatal("inspection started before acknowledgement", err)
			}
			refresh := func() {
				t.Helper()
				now = time.Unix(f.base.auth.clock.Load(), 0)
				for _, p := range []*identity.Principal{f.base.admin, f.base.buyer, f.base.other} {
					if _, e := f.base.auth.client.AuthSession.UpdateOneID(p.Session.ID).SetAuthenticatedAt(now).SetMfaVerifiedAt(now).SetLastSeenAt(now).SetExpiresAt(now.Add(8 * time.Hour)).Save(ctx); e != nil {
						t.Fatal(e)
					}
					account, e := f.base.auth.client.User.Get(ctx, p.User.ID)
					if e != nil {
						t.Fatal(e)
					}
					p.User = account
				}
			}
			f.base.auth.clock.Add(int64(48 * time.Hour / time.Second))
			refresh()
			delivery, err = f.resale.ChangeDelivery(ctx, f.base.buyer, purchase.Order.ID, "acknowledge", false, resale.DeliveryChange{Version: delivery.Version, Instructions: "I received and tested the complete ownership handoff.", Accept: true})
			if err != nil || delivery.DisputeUntil == nil || !delivery.DisputeUntil.Equal(now.Add(168*time.Hour)) {
				t.Fatal("late acknowledgement shortened accepted inspection", delivery, err)
			}
			refund := func(kind, amount string) {
				t.Helper()
				record, e := f.store.OpenCase(ctx, f.base.buyer, purchase.Order.ID, false, payments.CaseInput{RequestKey: uuid.NewString(), Kind: kind, Note: "Review the partial buyer refund while retaining ownership."})
				if e != nil {
					t.Fatal(e)
				}
				record, e = f.store.ChangeCase(ctx, f.base.admin, record.ID, "decide", true, payments.CaseChange{Version: record.Version, Outcome: "retain", Note: "Retain this delivered account and refund the agreed amount."})
				if e != nil {
					t.Fatal(e)
				}
				history, e := f.store.History(ctx, f.base.admin, purchase.Order.ID, true)
				if e != nil || len(history.Receipts) != 1 {
					t.Fatal(e)
				}
				proposal, e := f.store.ProposeRefund(ctx, f.base.admin, record.ID, payments.RefundInput{RequestKey: uuid.NewString(), ReceiptID: history.Receipts[0].ID, Amount: amount, Terms: "Credit the separately approved buyer refund to their wallet."})
				if e != nil {
					t.Fatal(e)
				}
				if _, e = f.store.ApproveRefund(ctx, f.base.admin, proposal.ID, reviewedWalletRefundContext(ctx, t, f.paymentFixture, proposal, "Approve the exact buyer refund independently of the seller.")); e != nil {
					t.Fatal(e)
				}
				if _, e = f.store.ChangeCase(ctx, f.base.buyer, record.ID, "accept", false, payments.CaseChange{Version: record.Version, Note: "I accept the partial refund and retain this account."}); e != nil {
					t.Fatal(e)
				}
			}
			refund("dispute", "1.23")
			review, err := f.store.SellerSettlement(ctx, f.base.admin, original.ID)
			if err != nil || !review.Required || !review.MayDecide || review.OriginalMinor != "1057" || review.RefundedMinor != "123" {
				t.Fatal("buyer refund did not create separate review", review, err)
			}
			if _, err = f.store.SellerSettlement(ctx, f.base.other, original.ID); err == nil {
				t.Fatal("seller read internal review evidence")
			}
			input := payments.SellerSettlementInput{RequestKey: uuid.NewString(), ReviewToken: review.ReviewToken, Decision: "preserve", PayableMinor: "1057", Reason: "Staff reviewed seller responsibility independently.", Basis: "Accepted agreement and separate reviewed seller consent.", Evidence: "Private synthetic ownership evidence and support references.", SellerResponse: "Seller reviewed and accepted the documented settlement."}
			first, err := f.store.DecideSellerSettlement(ctx, f.base.admin, original.ID, input)
			if err != nil || first.Required || first.DecisionID == "" {
				t.Fatal(err)
			}
			again, err := f.store.DecideSellerSettlement(ctx, f.base.admin, original.ID, input)
			if err != nil || again.DecisionID != first.DecisionID || len(again.History) != 1 {
				t.Fatal("settlement retry duplicated a decision", err)
			}
			refund("payment", "1.00")
			review, err = f.store.SellerSettlement(ctx, f.base.admin, original.ID)
			if err != nil || !review.Required || review.RefundedMinor != "223" {
				t.Fatal("new buyer refund did not invalidate unreleased settlement", review, err)
			}
			input.RequestKey = uuid.NewString()
			if _, err = f.store.DecideSellerSettlement(ctx, f.base.admin, original.ID, input); err == nil {
				t.Fatal("stale refund evidence accepted")
			}
			input.ReviewToken = review.ReviewToken
			input.Decision = decision
			input.PayableMinor = "500"
			if decision == "cancel" {
				input.PayableMinor = "0"
			}
			settled, err := f.store.DecideSellerSettlement(ctx, f.base.admin, original.ID, input)
			if err != nil || settled.Required || settled.PayableMinor != input.PayableMinor || len(settled.History) != 2 {
				t.Fatal("current reviewed decision missing", settled, err)
			}
			payouts, err = f.store.SellerPayouts(ctx, f.base.other, f.offer.SubmissionID, false)
			if err != nil || len(payouts) != 1 || payouts[0].Amount != original.Amount {
				t.Fatal("accepted seller net rewritten", payouts, err)
			}
			public, err := json.Marshal(payouts[0])
			if err != nil {
				t.Fatal(err)
			}
			if strings.Contains(string(public), "Private synthetic") || strings.Contains(string(public), "refunded_minor") {
				t.Fatal("staff settlement evidence leaked to seller")
			}
			exporter := privacy.New(f.base.auth.client, f.base.auth.service, func() time.Time { return time.Unix(f.base.auth.clock.Load(), 0) })
			export, err := exporter.Export(ctx, f.base.other, privacy.ExportInput{Section: "seller_settlements"})
			if err != nil || len(export.Records) != 2 {
				t.Fatal("own seller settlement export", export, err)
			}
			exported, err := json.Marshal(export)
			if err != nil {
				t.Fatal(err)
			}
			for _, private := range []string{input.Reason, input.Evidence, input.Basis, input.SellerResponse, "refunded_minor", "reason", "evidence"} {
				if strings.Contains(string(exported), private) {
					t.Fatal("seller export exposed private settlement material", private)
				}
			}
			approve := payments.TransferChange{Version: payouts[0].Version, Reason: "Release only the reviewed eligible seller proceeds.", SettlementID: settled.DecisionID, PayableMinor: settled.PayableMinor}
			if _, err = f.store.ApproveSellerPayout(ctx, f.base.admin, original.ID, approve); err == nil {
				t.Fatal("settlement decision bypassed inspection or cancellation")
			}
			f.base.auth.clock.Add(int64(169 * time.Hour / time.Second))
			refresh()
			if decision == "cancel" {
				if _, err = f.store.ApproveSellerPayout(ctx, f.base.admin, original.ID, approve); err == nil {
					t.Fatal("cancelled obligation released")
				}
			} else {
				bad := approve
				bad.PayableMinor = "1057"
				if _, err = f.store.ApproveSellerPayout(ctx, f.base.admin, original.ID, bad); err == nil {
					t.Fatal("release ignored reviewed payable binding")
				}
				paid, e := f.store.ApproveSellerPayout(ctx, f.base.admin, original.ID, approve)
				if e != nil || paid.Amount != original.Amount || paid.WalletCredit == nil || paid.WalletCredit.AmountMinor != "500" {
					t.Fatal("actual seller credit confused with original obligation", paid, e)
				}
				if _, e = f.store.ApproveSellerPayout(ctx, f.base.admin, original.ID, approve); e == nil {
					t.Fatal("seller credit repeated")
				}
			}
			wallet, err := f.store.Wallet(ctx, f.base.other)
			want := "500"
			if decision == "cancel" {
				want = "0"
			}
			if err != nil || wallet.AvailableMinor != want {
				t.Fatal("incorrect seller cash", wallet, err)
			}
			buyer, err := f.store.Wallet(ctx, f.base.buyer)
			if err != nil || buyer.AvailableMinor != "223" {
				t.Fatal("seller decision changed buyer refunds", buyer, err)
			}
		})
	}
}
