package payments

import (
	"context"
	"encoding/json"
	"math/big"
	"net/http"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/paymentallocation"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/servicecase"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopdelivery"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletrefund"
)

// ShopRefundReview is an exact, receipt-backed later refund for a failed delivery.
type ShopRefundReview struct {
	OrderID         string                     `json:"order_id"`
	OrderVersion    int                        `json:"order_version"`
	DeliveryVersion int                        `json:"delivery_version"`
	ActiveCaseID    string                     `json:"active_case_id"`
	Eligible        bool                       `json:"eligible"`
	BlockedReason   string                     `json:"blocked_reason"`
	Quote           *walletrefund.ShopDecision `json:"quote"`
}

// ShopRefundInput binds the deliberate decision to the viewed amount and sources.
type ShopRefundInput struct {
	RequestKey      string `json:"request_key"`
	OrderVersion    int    `json:"order_version"`
	DeliveryVersion int    `json:"delivery_version"`
	RemainingMinor  string `json:"remaining_minor"`
	ReviewToken     string `json:"review_token"`
	Reason          string `json:"reason"`
}

func shopRefundReview(ctx context.Context, tx *ent.Tx, id string) (ShopRefundReview, error) {
	out := ShopRefundReview{OrderID: id}
	row, err := tx.Order.Query().Where(order.IDEQ(id), order.KindEQ(order.KindShop)).Only(ctx)
	if err != nil {
		return out, err
	}
	out.OrderVersion = row.Version
	work, err := tx.ShopDelivery.Query().Where(shopdelivery.OrderIDEQ(id)).Only(ctx)
	if ent.IsNotFound(err) {
		out.BlockedReason = "delivery_not_failed"
		return out, nil
	}
	if err != nil {
		return out, err
	}
	out.DeliveryVersion = work.Version
	out.Quote, err = walletrefund.ShopQuote(ctx, tx, row)
	if err != nil {
		return out, err
	}
	active, err := tx.ServiceCase.Query().Where(servicecase.ActiveOrderIDEQ(id)).Only(ctx)
	if err != nil && !ent.IsNotFound(err) {
		return out, err
	}
	if active != nil {
		out.ActiveCaseID = active.ID
		out.BlockedReason = "active_service_case"
		return out, nil
	}
	switch {
	case work.State != "failed":
		out.BlockedReason = "delivery_not_failed"
	case out.Quote == nil:
		out.BlockedReason = "historical_payment_review"
	case out.Quote.RemainingMinor == "0":
		out.BlockedReason = "nothing_remaining"
	default:
		out.Eligible = true
	}
	return out, nil
}

// ShopRefundReview returns a staff-only quote and never reserves or credits funds.
func (s *Store) ShopRefundReview(ctx context.Context, p *identity.Principal, id string) (ShopRefundReview, error) {
	if !validID(id) {
		return ShopRefundReview{}, ErrInvalid
	}
	var out ShopRefundReview
	err := s.auth.AuthorizedTransaction(ctx, p, "admin", false, func(tx *ent.Tx, _ *identity.Principal) error {
		var e error
		out, e = shopRefundReview(ctx, tx, id)
		return e
	})
	return out, err
}

// RefundFailedShop credits the same shared cap without reopening delivery.
func (s *Store) RefundFailedShop(ctx context.Context, p *identity.Principal, id string, input ShopRefundInput) (TransferView, error) {
	if !validID(id) || !validID(input.RequestKey) || input.OrderVersion < 1 || input.DeliveryVersion < 1 || !validText(input.Reason, 10, 2000) || input.ReviewToken == "" {
		return TransferView{}, ErrInvalid
	}
	raw, err := json.Marshal(struct {
		Order string
		Input ShopRefundInput
	}{id, input})
	if err != nil {
		return TransferView{}, err
	}
	digest := s.auth.RequestDigest("shop-refund-after-failure", raw)
	var result TransferView
	err = s.auth.StaffTransaction(ctx, p, true, func(tx *ent.Tx, current *identity.Principal) error {
		old, e := tx.MoneyTransfer.Get(ctx, input.RequestKey)
		if e != nil && !ent.IsNotFound(e) {
			return e
		}
		if old != nil {
			if old.OrderID != id || old.Kind != "refund" || old.RequestHash != digest {
				return ErrConflict
			}
			result, e = transferView(ctx, tx.Client(), old)
			return e
		}
		review, e := shopRefundReview(ctx, tx, id)
		if e != nil {
			return e
		}
		if !review.Eligible || review.Quote == nil || review.OrderVersion != input.OrderVersion || review.DeliveryVersion != input.DeliveryVersion || review.Quote.RemainingMinor != input.RemainingMinor || review.Quote.ReviewToken != input.ReviewToken {
			return ErrConflict
		}
		row, e := tx.Order.Get(ctx, id)
		if e != nil {
			return e
		}
		a, e := tx.PaymentAllocation.Query().Where(paymentallocation.ContractIDEQ(row.CurrentContract), paymentallocation.OrderIDEQ(id)).Only(ctx)
		if e != nil {
			return e
		}
		receipt, e := tx.PaymentReceipt.Get(ctx, a.ReceiptID)
		if e != nil {
			return e
		}
		cents, e := walletledger.Cents(input.RemainingMinor)
		if e != nil {
			return ErrInvalid
		}
		amount := big.NewRat(cents, 100).FloatString(2)
		if e = walletrefund.Post(ctx, tx, receipt, input.RequestKey, amount, s.instant(), walletledger.Metadata{ActorID: current.User.ID, Reason: input.Reason, Context: map[string]string{"order_id": id, "transfer_id": input.RequestKey}}); e != nil {
			return e
		}
		transfer, e := tx.MoneyTransfer.Create().SetID(input.RequestKey).SetRequestHash(digest).SetKind("refund").SetOrderID(id).SetReceiptID(receipt.ID).SetCaseID("").SetUserID(row.UserID).SetAccount("wallet").SetCurrency("USD").SetNetwork("wallet").SetAmount(amount).SetTerms(input.Reason).SetRecipient(map[string]any{}).SetApprovedBy(current.User.ID).SetApprovedAt(s.instant()).SetState("confirmed").SetCreatedAt(s.instant()).SetUpdatedAt(s.instant()).Save(ctx)
		if e != nil {
			return e
		}
		if e = s.transferEvent(ctx, tx, current, transfer, "shop_refund_after_failure"); e != nil {
			return e
		}
		if e = s.transferReason(ctx, tx, current, transfer, input.Reason); e != nil {
			return e
		}
		result, e = transferView(ctx, tx.Client(), transfer)
		return e
	})
	return result, err
}

func (s *Store) registerFinancialFlows(mux *http.ServeMux) {
	register := func(pattern string, fn func(http.ResponseWriter, *http.Request, *identity.Principal) error) {
		mux.HandleFunc(pattern, s.auth.ProtectRate("admin", "payments.flows", 300, time.Hour, func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
			w.Header().Set("Cache-Control", "no-store")
			return problem(w, fn(w, r, p))
		}))
	}
	register("GET /api/v1/admin/refunds/{id}/wallet-review", func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
		v, e := s.RefundApprovalReview(r.Context(), p, r.PathValue("id"))
		if e != nil {
			return e
		}
		return write(w, v)
	})
	register("GET /api/v1/admin/orders/{id}/wallet-refund", func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
		v, e := s.ShopRefundReview(r.Context(), p, r.PathValue("id"))
		if e != nil {
			return e
		}
		return write(w, v)
	})
	register("POST /api/v1/admin/orders/{id}/wallet-refund", func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
		var input ShopRefundInput
		if e := read(r, &input); e != nil {
			return e
		}
		v, e := s.RefundFailedShop(r.Context(), p, r.PathValue("id"), input)
		if e != nil {
			return e
		}
		return write(w, v)
	})
	s.registerSellerSettlements(register)
}
