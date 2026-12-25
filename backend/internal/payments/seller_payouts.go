package payments

import (
	"context"
	"encoding/json"
	"errors"
	"math/big"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountdelivery"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountlisting"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountreservation"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/moneytransfer"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/ordercontract"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/paymentallocation"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/selleroffer"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/servicecase"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/notifications"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/resale"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletrefund"
)

// SellerObligationHandler creates one contractual direct payout record, never moves funds.
func (s *Store) SellerObligationHandler() jobs.Handler {
	return func(ctx context.Context, job jobs.Job) error {
		var input struct {
			OfferID string `json:"offer_id"`
		}
		if err := json.Unmarshal(job.Payload, &input); err != nil || !validID(input.OfferID) {
			return ErrInvalid
		}
		return s.fenced(ctx, func(tx *ent.Tx) error {
			old, err := tx.MoneyTransfer.Query().Where(moneytransfer.SellerOfferIDEQ(input.OfferID)).Exist(ctx)
			if err != nil {
				return err
			}
			if old {
				return nil
			}
			offer, err := tx.SellerOffer.Get(ctx, input.OfferID)
			if err != nil {
				return err
			}
			if offer.State != "accepted" || offer.AcceptedAt == nil {
				return ErrConflict
			}
			// A consignment sold under an approved seller discount pays the
			// discounted, seller-consented amount.
			terms, _, err := resale.EffectiveTerms(ctx, tx.Client(), offer)
			if err != nil {
				return err
			}
			if terms.Commission != nil && !terms.Commission.Valid(terms.Amount) {
				return ErrConflict
			}
			if _, err = refundAmount(terms.Amount); err != nil {
				return err
			}
			account := s.account
			description := "Direct payout under your accepted seller offer " + offer.ID + ". The exact amount and route shown here are bound to that offer; its accepted timing, fees and ownership terms apply."
			if terms.Network == "wallet" && terms.Currency == "usd" {
				if terms.Commission == nil || terms.Commission.Rate != "1" {
					return ErrConflict
				}
				account = "wallet"
				description = "Your accepted net proceeds are payable to your USD wallet after the eligibility conditions in your seller agreement are met."
			}
			if account == "" {
				return ErrUnavailable
			}
			row, err := tx.MoneyTransfer.Create().SetKind("seller_payout").SetSellerOfferID(offer.ID).SetRequestHash(s.auth.RequestDigest("seller-obligation", []byte(offer.ID))).SetCaseID("").SetReceiptID("").SetOrderID("").SetUserID(offer.SellerID).SetAccount(account).SetCurrency(terms.Currency).SetNetwork(terms.Network).SetAmount(terms.Amount).SetTerms(description).SetRecipient(map[string]any{}).SetCreatedAt(s.instant()).SetUpdatedAt(s.instant()).Save(ctx)
			if err != nil {
				return err
			}
			return s.transferEvent(ctx, tx, nil, row, "obligation_created")
		})
	}
}
func (s *Store) sellerEvent(ctx context.Context, tx *ent.Tx, p *identity.Principal, row *ent.MoneyTransfer, transferAction string) error {
	if row.SellerOfferID == nil {
		return ErrInvalid
	}
	offer, err := tx.SellerOffer.Get(ctx, *row.SellerOfferID)
	if err != nil {
		return err
	}
	parent, err := tx.AccountSubmission.Get(ctx, offer.SubmissionID)
	if err != nil {
		return err
	}
	if parent.Version >= maxVersion {
		return ErrConflict
	}
	note := "Your direct seller payout record has an update. Review its status and any required action."
	if row.Network == "wallet" {
		note = "Review the status of your seller wallet proceeds under your accepted offer."
		if transferAction == "wallet_credited" {
			note = "Staff approved your net seller proceeds. The credit is available in your wallet."
		}
	}
	if transferAction == "manual_confirmed" {
		note = "PLAYORA staff recorded completion of your external crypto payout. Review the transaction details in your payout record."
	}
	parent, err = tx.AccountSubmission.UpdateOneID(parent.ID).AddVersion(1).SetCurrentNote(note).SetUpdatedAt(s.instant()).Save(ctx)
	if err != nil {
		return err
	}
	role := "system"
	if p != nil {
		role = "staff"
		if p.User.ID == parent.UserID {
			role = "seller"
		}
	}
	action := "seller_payout_updated"
	if row.State == "confirmed" && transferAction == "confirmed" && p == nil {
		action = "seller_payout_confirmed"
	}
	event, err := tx.SubmissionEvent.Create().SetSubmissionID(parent.ID).SetVersion(parent.Version).SetState(string(parent.State)).SetAction(action).SetMessage(parent.CurrentNote).SetActorRole(role).SetCreatedAt(s.instant()).Save(ctx)
	if err != nil {
		return err
	}
	return notifications.Enqueue(ctx, tx, parent.UserID, parent.ID, event.ID, "submission_seller", s.instant())
}
func (s *Store) transferEligible(ctx context.Context, tx *ent.Tx, row *ent.MoneyTransfer) error {
	if row.Kind == "seller_payout" {
		_, err := s.sellerEligible(ctx, tx, row)
		return err
	}
	if row.Kind != "refund" {
		return ErrInvalid
	}
	record, err := tx.ServiceCase.Get(ctx, row.CaseID)
	if err != nil {
		return err
	}
	if record.ActiveOrderID == nil || record.State != "decided" {
		return ErrConflict
	}
	receipt, err := tx.PaymentReceipt.Get(ctx, row.ReceiptID)
	if err != nil {
		return err
	}
	return s.refundCap(ctx, tx, receipt, new(big.Rat))
}
func (s *Store) sellerEligible(ctx context.Context, tx *ent.Tx, row *ent.MoneyTransfer) (time.Time, error) {
	if row.SellerOfferID == nil || row.Kind != "seller_payout" || row.ReceiptID != "" || row.CaseID != "" || row.OrderID != "" {
		return time.Time{}, ErrConflict
	}
	offer, err := tx.SellerOffer.Get(ctx, *row.SellerOfferID)
	if err != nil {
		return time.Time{}, err
	}
	if offer.State != "accepted" || offer.SellerID != row.UserID {
		return time.Time{}, ErrConflict
	}
	terms, _, err := resale.EffectiveTerms(ctx, tx.Client(), offer)
	if err != nil {
		return time.Time{}, err
	}
	if terms.Commission != nil && !terms.Commission.Valid(terms.Amount) {
		return time.Time{}, ErrConflict
	}
	if terms.Amount != row.Amount || terms.Currency != row.Currency || terms.Network != row.Network {
		return time.Time{}, ErrConflict
	}
	var anchor time.Time
	switch terms.Model {
	case "buy_first":
		handover, err := resale.SellerHandover(ctx, tx, offer, s.instant())
		if err != nil {
			return time.Time{}, err
		}
		if handover.State != "received" || handover.ReceivedAt == nil {
			return time.Time{}, ErrConflict
		}
		anchor = *handover.ReceivedAt
	case "consignment":
		review, reviewErr := sellerSettlementReview(ctx, tx.Client(), row)
		if reviewErr != nil {
			return time.Time{}, reviewErr
		}
		if review != nil && review.Required {
			return time.Time{}, ErrConflict
		}
		reservation, err := soldReservation(ctx, tx.Client(), offer.ID)
		if err != nil {
			return time.Time{}, err
		}
		delivery, err := tx.AccountDelivery.Query().Where(accountdelivery.OrderIDEQ(reservation.OrderID), accountdelivery.StateEQ("acknowledged")).Only(ctx)
		if err != nil {
			return time.Time{}, err
		}
		purchase, err := tx.Order.Get(ctx, reservation.OrderID)
		if err != nil {
			return time.Time{}, err
		}
		if string(purchase.State) != "completed" {
			return time.Time{}, ErrConflict
		}
		contract, contractErr := tx.OrderContract.Get(ctx, purchase.CurrentContract)
		if contractErr != nil {
			return time.Time{}, contractErr
		}
		if contract.PaymentState != ordercontract.PaymentStateSettled || contract.ActiveOrderID == nil {
			return time.Time{}, ErrConflict
		}
		blocked, err := tx.ServiceCase.Query().Where(servicecase.ActiveOrderIDEQ(purchase.ID)).Exist(ctx)
		if err != nil {
			return time.Time{}, err
		}
		if blocked {
			return time.Time{}, ErrConflict
		}
		allocation, err := tx.PaymentAllocation.Query().Where(paymentallocation.ContractIDEQ(purchase.CurrentContract)).Only(ctx)
		if err != nil {
			return time.Time{}, err
		}
		receipt, err := tx.PaymentReceipt.Get(ctx, allocation.ReceiptID)
		if err != nil {
			return time.Time{}, err
		}
		if receipt.State != "confirmed" {
			return time.Time{}, ErrConflict
		}
		refunds, err := tx.MoneyTransfer.Query().Where(moneytransfer.OrderIDEQ(purchase.ID), moneytransfer.KindEQ("refund"), moneytransfer.StateNotIn("confirmed", "cancelled")).Exist(ctx)
		if err != nil {
			return time.Time{}, err
		}
		if refunds {
			return time.Time{}, ErrConflict
		}
		until, deadlineErr := resale.InspectionUntil(purchase, delivery)
		if deadlineErr != nil {
			return time.Time{}, deadlineErr
		}
		if until == nil {
			return time.Time{}, ErrConflict
		}
		anchor = *until
	default:
		return time.Time{}, ErrInvalid
	}
	due := anchor.Add(time.Duration(terms.PayoutDelayHours) * time.Hour)
	if due.After(s.instant()) {
		return due, ErrConflict
	}
	return due, nil
}

func soldReservation(ctx context.Context, client *ent.Client, offerID string) (*ent.AccountReservation, error) {
	listing, err := client.AccountListing.Query().Where(accountlisting.OfferIDEQ(offerID), accountlisting.StateEQ("sold")).Only(ctx)
	if err != nil {
		return nil, err
	}
	return client.AccountReservation.Query().Where(accountreservation.ActiveListingIDEQ(listing.ID), accountreservation.StateEQ("paid")).Only(ctx)
}

// sellerCredit is staff-only: how the buyer paid, when granted credit paid for a
// consignment sale. PLAYORA's own purchase (buy first) has no buyer payment.
func sellerCredit(ctx context.Context, client *ent.Client, row *ent.MoneyTransfer) (*walletledger.CreditFunding, error) {
	if row.Kind != "seller_payout" || row.SellerOfferID == nil {
		return nil, nil
	}
	offer, err := client.SellerOffer.Get(ctx, *row.SellerOfferID)
	if err != nil {
		return nil, err
	}
	terms, _, err := resale.EffectiveTerms(ctx, client, offer)
	if err != nil {
		return nil, err
	}
	if terms.Model != "consignment" {
		return nil, nil
	}
	reservation, err := soldReservation(ctx, client, offer.ID)
	if ent.IsNotFound(err) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	kind, reference := "legacy_seller_payout", row.ID
	if walletrefund.IsWallet(row.Currency, row.Network) {
		kind, reference = "seller_proceeds", *row.SellerOfferID
	}
	return walletledger.OrderCredit(ctx, client, reservation.OrderID, kind, reference)
}

// SellerPayouts exposes contractual payment records only to the seller or staff reviewing that submission.
func (s *Store) SellerPayouts(ctx context.Context, p *identity.Principal, id string, admin bool) ([]TransferView, error) {
	result := []TransferView{}
	if !validID(id) {
		return result, ErrInvalid
	}
	capability := "account"
	if admin {
		capability = "admin"
	}
	err := s.auth.AuthorizedTransaction(ctx, p, capability, false, func(tx *ent.Tx, current *identity.Principal) error {
		parent, e := tx.AccountSubmission.Get(ctx, id)
		if e != nil {
			return e
		}
		if !admin && parent.UserID != current.User.ID {
			return &ent.NotFoundError{}
		}
		offers, e := tx.SellerOffer.Query().Where(selleroffer.SubmissionIDEQ(id)).Limit(100).All(ctx)
		if e != nil {
			return e
		}
		ids := []string{}
		for _, offer := range offers {
			ids = append(ids, offer.ID)
		}
		rows, e := tx.MoneyTransfer.Query().Where(moneytransfer.SellerOfferIDIn(ids...)).Order(ent.Desc(moneytransfer.FieldCreatedAt)).Limit(100).All(ctx)
		if e != nil {
			return e
		}
		result = []TransferView{}
		for _, row := range rows {
			v, e := transferView(ctx, tx.Client(), row)
			if e != nil {
				return e
			}
			v.ManualRecording, e = s.manualRecording(ctx, tx, row)
			if e != nil {
				return e
			}
			if admin {
				if v.CreditFunding, e = sellerCredit(ctx, tx.Client(), row); e != nil {
					return e
				}
			}
			if row.State != "confirmed" && row.State != "cancelled" {
				due, eligibleErr := s.sellerEligible(ctx, tx, row)
				if eligibleErr != nil && !errors.Is(eligibleErr, ErrConflict) && !ent.IsNotFound(eligibleErr) {
					return eligibleErr
				}
				if !due.IsZero() {
					v.DueAt = &due
				}
			}
			result = append(result, v)
		}
		return nil
	})
	return result, err
}
