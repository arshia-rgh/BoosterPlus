package discounts

import (
	"context"
	"encoding/json"
	"strconv"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/sellerdiscount"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/accountpricing"
)

// Seller discount states. "live" and "ended" are derived from approved rows.
const (
	SellerPending   = "pending"
	SellerApproved  = "approved"
	SellerRejected  = "rejected"
	SellerWithdrawn = "withdrawn"
	SellerRemoved   = "removed"
	SellerClosed    = "closed"
	SellerExpired   = "expired"
)

// SellerFigures are the immutable amounts a seller consented to. The seller
// side uses the original agreement's conversion basis, never a new rate.
type SellerFigures struct {
	OriginalBuyer  accountpricing.Buyer  `json:"original_buyer"`
	Buyer          accountpricing.Buyer  `json:"buyer"`
	OriginalSeller accountpricing.Seller `json:"original_seller"`
	Seller         accountpricing.Seller `json:"seller"`
	PercentOff     int                   `json:"percent_off"`
	Currency       string                `json:"currency"`
	Network        string                `json:"network"`
	ConsentText    string                `json:"consent_text"`
	PreviewHash    string                `json:"preview_hash"`
}

// SellerToken references an approved seller discount.
func SellerToken(id string, version int) string { return priceToken(id, version) }

// DecodeSeller parses a stored seller discount's figures.
func DecodeSeller(data map[string]any) (SellerFigures, error) {
	var out SellerFigures
	raw, err := json.Marshal(data)
	if err != nil {
		return out, err
	}
	err = json.Unmarshal(raw, &out)
	return out, err
}

// SellerLive is an approved, unexpired seller discount for one listing.
type SellerLive struct {
	Row     *ent.SellerDiscount
	Figures SellerFigures
}

// SellerRowLive reports whether an approved row still changes the price at now.
func SellerRowLive(row *ent.SellerDiscount, now time.Time) bool {
	return row.State == SellerApproved && row.LiveListingID != nil && (row.EndsAt == nil || now.Before(*row.EndsAt))
}

// LiveSeller returns the listing's live seller discount, if any.
func LiveSeller(ctx context.Context, client *ent.Client, listingID string, now time.Time) (*SellerLive, error) {
	row, err := client.SellerDiscount.Query().Where(sellerdiscount.LiveListingIDEQ(listingID)).Only(ctx)
	if ent.IsNotFound(err) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	if !SellerRowLive(row, now) {
		return nil, nil
	}
	figures, err := DecodeSeller(row.Data)
	if err != nil {
		return nil, err
	}
	return &SellerLive{row, figures}, nil
}

// Listing is the server price facts of one account listing.
type Listing struct {
	ID       string
	GameID   string
	Origin   string
	OfferID  *string
	Currency string
	Total    int64
	// Base is the commissioned USD base; zero for legacy listings without one.
	Base int64
	// Undiscountable marks price facts that could not be read exactly; such a
	// listing always shows and charges its published price.
	Undiscountable bool
}

// AccountPrice is a listing's public price with what a reservation captures.
type AccountPrice struct {
	View       PriceView
	Adjustment *Adjustment
	// Buyer is the discounted buyer snapshot; nil without a discount.
	Buyer *accountpricing.Buyer
	Token string
	// FloorReason explains a clamp for staff previews.
	FloorReason string
}

// Account resolves a listing's price: an approved seller discount for seller
// consignment, otherwise the best staff rule (never below what PLAYORA paid).
func (s *Set) Account(ctx context.Context, client *ent.Client, l Listing) (AccountPrice, error) {
	plain := AccountPrice{View: Plain(l.Currency, l.Total)}
	if l.Currency != "USD" || l.Undiscountable {
		return plain, nil
	}
	if l.Origin == "consignment" {
		live, err := LiveSeller(ctx, client, l.ID, s.now())
		if err != nil || live == nil {
			return plain, err
		}
		if price, consistent := sellerPrice(l, live); consistent {
			return price, nil
		}
		// A republished base no longer matches the consented figures: fail closed.
		return plain, nil
	}
	line := Line{Target: Target{Kind: KindAccount, ID: l.ID}, GameID: l.GameID, Original: l.Total, AccountBase: l.Base}
	if l.Origin == "buy_first" {
		// What PLAYORA paid is the floor; without a USD basis it is never discounted.
		paid, err := PurchaseCost(ctx, client, l.OfferID)
		if err != nil || paid == 0 {
			return plain, err
		}
		line.Floor, line.FloorReason = paid, FloorPurchaseCost
	} else if l.Origin != "playora" {
		return plain, nil
	}
	best := s.Best(line, "")
	if best == nil {
		return plain, nil
	}
	return AccountPrice{View: View(l.Currency, l.Total, best), Adjustment: Capture(best), Buyer: best.Outcome.Account, Token: best.Rule.Token(), FloorReason: best.Outcome.FloorReason}, nil
}

// sellerPrice projects an approved seller discount. consistent is false when
// the consented figures no longer match the published listing.
func sellerPrice(l Listing, live *SellerLive) (price AccountPrice, consistent bool) {
	f := live.Figures
	total, ok1 := ParseMinor(f.Buyer.TotalMinor)
	original, ok2 := ParseMinor(f.OriginalBuyer.TotalMinor)
	if !ok1 || !ok2 || original != l.Total || strconv.FormatInt(l.Base, 10) != f.OriginalBuyer.BaseMinor || total >= original {
		return AccountPrice{}, false
	}
	out := Outcome{OriginalMinor: original, FinalMinor: total, AmountOffMinor: original - total, PercentOff: percentOff(original, total), Account: &f.Buyer}
	token := SellerToken(live.Row.ID, live.Row.Version)
	adjustment := &Adjustment{Source: "seller", DiscountID: live.Row.ID, DiscountVersion: live.Row.Version, PercentOff: out.PercentOff,
		OriginalMinor: strconv.FormatInt(original, 10), AmountOffMinor: strconv.FormatInt(out.AmountOffMinor, 10)}
	return AccountPrice{View: Discounted(l.Currency, out, token, nil), Adjustment: adjustment, Buyer: &f.Buyer, Token: token}, true
}

func (s *Set) now() time.Time {
	if s == nil || s.Now.IsZero() {
		return time.Now().UTC()
	}
	return s.Now
}

// PurchaseCost reads the accepted buy-first offer's USD net paid to the seller.
func PurchaseCost(ctx context.Context, client *ent.Client, offerID *string) (int64, error) {
	if offerID == nil {
		return 0, nil
	}
	offer, err := client.SellerOffer.Get(ctx, *offerID)
	if err != nil {
		return 0, err
	}
	var terms struct {
		Commission *accountpricing.Seller `json:"commission"`
	}
	raw, err := json.Marshal(offer.Data)
	if err != nil {
		return 0, err
	}
	if err = json.Unmarshal(raw, &terms); err != nil || terms.Commission == nil || offer.State != "accepted" {
		return 0, err
	}
	// An unreadable net amount is no USD basis: the listing is never discounted.
	paid, ok := ParseMinor(terms.Commission.NetMinor)
	if !ok {
		return 0, nil
	}
	return paid, nil
}
