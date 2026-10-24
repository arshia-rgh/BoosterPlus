package discounts

import (
	"crypto/sha256"
	"encoding/hex"
	"strconv"
	"time"
)

// priceToken is an opaque equality token, never a capability or a source hint.
// Staff and seller adjustments have the same representation; internal IDs,
// versions and attribution remain in immutable staff-only snapshots.
func priceToken(id string, version int) string {
	digest := sha256.Sum256([]byte("playora-price-v1\x00" + id + "\x00" + strconv.Itoa(version)))
	return "p:" + hex.EncodeToString(digest[:])
}

// Public is the customer-safe discount fact. Names, sources, floors, costs and
// seller data are never public.
type Public struct {
	PercentOff     int        `json:"percent_off"`
	AmountOffMinor string     `json:"amount_off_minor"`
	EndsAt         *time.Time `json:"ends_at,omitempty"`
	Token          string     `json:"token"`
}

// PriceView is the one public price unit. OriginalMinor and Discount are present
// only when a discount lowers the price.
type PriceView struct {
	Currency      string  `json:"currency"`
	AmountMinor   string  `json:"amount_minor"`
	OriginalMinor string  `json:"original_minor,omitempty"`
	Discount      *Public `json:"discount,omitempty"`
}

// Plain is an undiscounted price.
func Plain(currency string, amount int64) PriceView {
	return PriceView{Currency: currency, AmountMinor: strconv.FormatInt(amount, 10)}
}

// View projects a line's best result; nil means the original price applies.
func View(currency string, original int64, best *Result) PriceView {
	if best == nil || !best.Outcome.Saves() {
		return Plain(currency, original)
	}
	return Discounted(currency, best.Outcome, best.Rule.Token(), best.Rule.PublicEnd())
}

// Discounted projects an outcome with its token and optional public end date.
func Discounted(currency string, out Outcome, token string, ends *time.Time) PriceView {
	if !out.Saves() {
		return Plain(currency, out.OriginalMinor)
	}
	return PriceView{Currency: currency, AmountMinor: strconv.FormatInt(out.FinalMinor, 10), OriginalMinor: strconv.FormatInt(out.OriginalMinor, 10),
		Discount: &Public{PercentOff: out.PercentOff, AmountOffMinor: strconv.FormatInt(out.AmountOffMinor, 10), EndsAt: ends, Token: token}}
}

// PublicEnd is the end date only when staff opted to show it.
func (r Rule) PublicEnd() *time.Time {
	if !r.Definition.ShowEndDate || r.Definition.EndsAt == nil {
		return nil
	}
	end := *r.Definition.EndsAt
	return &end
}

// Adjustment is the immutable discount captured in a contract. Source,
// DiscountID, DiscountVersion and FloorReason are staff-only and are removed
// from customer projections.
type Adjustment struct {
	Source          string `json:"source,omitempty"`
	DiscountID      string `json:"discount_id,omitempty"`
	DiscountVersion int    `json:"discount_version,omitempty"`
	PercentOff      int    `json:"percent_off"`
	OriginalMinor   string `json:"original_minor"`
	AmountOffMinor  string `json:"amount_off_minor"`
	FloorReason     string `json:"floor_reason,omitempty"`
}

// Customer drops staff-only attribution.
func (a *Adjustment) Customer() *Adjustment {
	if a == nil {
		return nil
	}
	out := *a
	out.Source, out.DiscountID, out.DiscountVersion, out.FloorReason = "", "", 0, ""
	return &out
}

// Capture records a staff rule's outcome for a contract.
func Capture(best *Result) *Adjustment {
	if best == nil || !best.Outcome.Saves() {
		return nil
	}
	return &Adjustment{Source: "staff", DiscountID: best.Rule.ID, DiscountVersion: best.Rule.Version, PercentOff: best.Outcome.PercentOff,
		OriginalMinor: strconv.FormatInt(best.Outcome.OriginalMinor, 10), AmountOffMinor: strconv.FormatInt(best.Outcome.AmountOffMinor, 10), FloorReason: best.Outcome.FloorReason}
}

// LineLabel is the fixed breakdown wording agreed with design.
func LineLabel(percent int) string {
	if percent < 1 {
		return "Discount"
	}
	return "Discount (" + strconv.Itoa(percent) + "%)"
}

// TokenOf returns the token a customer must echo for this result ("" for none).
func TokenOf(best *Result) string {
	if best == nil || !best.Outcome.Saves() {
		return ""
	}
	return best.Rule.Token()
}
