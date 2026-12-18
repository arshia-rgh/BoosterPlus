// Package orders owns unpaid requests, quotes, accepted contracts and saved offers.
package orders

import (
	"encoding/json"
	"errors"
	"math/big"
	"regexp"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/accountpricing"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
)

// ErrConflict requires a fresh order/quote instead of silently overwriting state.
var ErrConflict = errors.New("order state or accepted price changed")

// Invalid reports customer-safe validation errors without echoing private values.
type Invalid struct{ Issues []catalog.Issue }

func (e *Invalid) Error() string { return "order validation failed" }
func invalid(path, message string) error {
	return &Invalid{[]catalog.Issue{{Path: path, Message: message}}}
}

var moneyPattern = regexp.MustCompile(`^[1-9][0-9]{0,11}$`)
var linePattern = regexp.MustCompile(`^-?(0|[1-9][0-9]{0,11})$`)

func text(value string, minimum, maximum int) bool {
	return utf8.ValidString(value) && utf8.RuneCountInString(strings.TrimSpace(value)) >= minimum && utf8.RuneCountInString(value) <= maximum && !strings.ContainsRune(value, 0)
}
func decode[T any](data map[string]any) (T, error) {
	var result T
	raw, err := json.Marshal(data)
	if err != nil {
		return result, err
	}
	err = json.Unmarshal(raw, &result)
	return result, err
}
func document(value any) (map[string]any, error) {
	raw, err := json.Marshal(value)
	if err != nil {
		return nil, err
	}
	var data map[string]any
	err = json.Unmarshal(raw, &data)
	return data, err
}

// CreateInput carries selections and acceptance assertions, not price authority.
type CreateInput struct {
	RequestKey            string          `json:"request_key"`
	ReleaseID             string          `json:"release_id"`
	Slug                  string          `json:"slug"`
	Service               string          `json:"service"`
	Package               string          `json:"package"`
	Variant               string          `json:"variant"`
	Kind                  string          `json:"kind"`
	Answers               catalog.Answers `json:"answers"`
	CouponCode            string          `json:"coupon_code"`
	AcceptTerms           bool            `json:"accept_terms"`
	TermsVersion          string          `json:"terms_version"`
	ExpectedAmount        string          `json:"expected_amount"`
	ExpectedCouponVersion int             `json:"expected_coupon_version"`
	// ExpectedDiscount echoes the discount token the customer reviewed ("" for none).
	ExpectedDiscount string `json:"expected_discount"`
}

// QuoteInput is an administrator's proposed agreement, never automatic charging.
type QuoteInput struct {
	PreviewHash      string              `json:"preview_hash,omitempty"`
	Version          int                 `json:"version"`
	AmountMinor      string              `json:"amount_minor"`
	Currency         string              `json:"currency"`
	Scope            string              `json:"scope"`
	Reason           string              `json:"reason"`
	Lines            []catalog.PriceLine `json:"lines"`
	DeliveryMinHours int                 `json:"delivery_min_hours"`
	DeliveryMaxHours int                 `json:"delivery_max_hours"`
	ExpiresAt        time.Time           `json:"expires_at"`
}

// Commercial is immutable once issued; acceptance copies it into a contract.
type Commercial struct {
	AccountPrice  *accountpricing.Buyer `json:"account_price,omitempty"`
	QuoteID       string                `json:"quote_id"`
	Revision      int                   `json:"revision"`
	Currency      string                `json:"currency"`
	SubtotalMinor string                `json:"subtotal_minor"`
	AmountMinor   string                `json:"amount_minor"`
	Discount      *catalog.Discount     `json:"discount,omitempty"`
	// PriceAdjustment is the automatic or seller discount captured at commitment.
	PriceAdjustment *discounts.Adjustment `json:"price_adjustment,omitempty"`
	// AccountDiscounted is the discounted account buyer snapshot (AccountPrice stays the original).
	AccountDiscounted *accountpricing.Buyer `json:"account_discounted,omitempty"`
	Lines             []catalog.PriceLine   `json:"lines"`
	Scope             string                `json:"scope"`
	Reason            string                `json:"reason"`
	DeliveryMinHours  int                   `json:"delivery_min_hours"`
	DeliveryMaxHours  int                   `json:"delivery_max_hours"`
	DeliveryBasis     string                `json:"delivery_basis,omitempty"`
	ExpiresAt         time.Time             `json:"expires_at"`
	TermsVersion      string                `json:"terms_version"`
}

// ListPrice contains only the immutable accepted amount, never an estimate or provider data.
type ListPrice struct {
	Currency      string `json:"currency"`
	AmountMinor   string `json:"amount_minor"`
	OriginalMinor string `json:"original_minor,omitempty"`
	// DiscountPercentOff tags lists when the accepted contract carries a discount.
	DiscountPercentOff *int `json:"discount_percent_off,omitempty"`
}

// Summary omits form snapshots and personal selections from bounded lists.
type Summary struct {
	ShopFailureReason string                `json:"shop_failure_reason,omitempty"`
	ShopRefund        *ShopFinancialOutcome `json:"shop_refund,omitempty"`
	ShopResolution    string                `json:"shop_resolution,omitempty"`
	Staff             *StaffSummary         `json:"staff,omitempty"`
	AcceptedPrice     *ListPrice            `json:"accepted_price,omitempty"`
	Unread            *bool                 `json:"unread,omitempty"`
	// UnreadCount is how many incoming messages the reader has not read across
	// the order's threads (card #566). The customer and staff lists and the
	// customer record set it; it is absent when the count could not be read.
	UnreadCount *int      `json:"unread_count,omitempty"`
	ID          string    `json:"id"`
	Version     int       `json:"version"`
	Kind        string    `json:"kind"`
	State       string    `json:"state"`
	Slug        string    `json:"slug"`
	Service     string    `json:"service"`
	Package     string    `json:"package"`
	Variant     string    `json:"variant"`
	GameName    string    `json:"game_name"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`

	// Title is the product name from the order's immutable snapshots (see
	// orderTitle); it is omitted when those snapshots carry no usable name.
	Title string `json:"title,omitempty"`

	// UnreadSharedCount is the part of UnreadCount in the order's shared chat;
	// the rest is in Private support. Only the customer record sets it (card
	// #649), so Messages can lead to the channel that has the messages.
	UnreadSharedCount *int `json:"unread_shared_count,omitempty"`
}

// ShopFinancialOutcome is the verified wallet refund total for the paid order.
type ShopFinancialOutcome struct {
	Status        string `json:"status"`
	RefundedMinor string `json:"refunded_minor"`
	CashMinor     string `json:"cash_minor"`
	PromoMinor    string `json:"promo_minor"`
}

// StaffSummary contains internal references only in an authorized staff queue.
type StaffSummary struct {
	SupplierDelivery bool `json:"supplier_delivery,omitempty"`
	// SupplierAttention uses the same rule as the "attention" delivery filter.
	SupplierAttention bool   `json:"supplier_attention,omitempty"`
	DeliveryState     string `json:"delivery_state,omitempty"`
	CustomerID        string `json:"customer_id"`
	AssignedID        string `json:"assigned_id"`
	PaymentState      string `json:"payment_state"`

	// CustomerName and AssignedName are display names for authorized staff
	// lists only, omitted when the person has none (or was erased).
	CustomerName string `json:"customer_name,omitempty"`
	AssignedName string `json:"assigned_name,omitempty"`
	// StateChangedAt is when the order entered its current state.
	StateChangedAt time.Time `json:"state_changed_at"`
}

// QuoteView exposes the customer's agreement but excludes internal staff identity.
type QuoteView struct {
	ID    string     `json:"id"`
	State string     `json:"state"`
	Data  Commercial `json:"data"`
}

// ContractView exposes the accepted total and financial lifecycle, not provider secrets.
type ContractView struct {
	ID           string     `json:"id"`
	PaymentState string     `json:"payment_state"`
	Data         Commercial `json:"data"`
}

// Detail contains only data available to the order's customer or administrators.
type Detail struct {
	Order      Summary          `json:"order"`
	Offer      catalog.Release  `json:"offer"`
	Answers    catalog.Answers  `json:"answers"`
	Estimate   catalog.Estimate `json:"estimate"`
	CouponCode string           `json:"coupon_code"`
	Quote      *QuoteView       `json:"quote,omitempty"`
	Contract   *ContractView    `json:"contract,omitempty"`
	// Buyer reaches the staff record only (#527), for its profile link.
	Buyer *Buyer `json:"customer,omitempty"`
}

// Buyer names an order's customer for staff: no email, role or account state.
type Buyer struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// Listing has a stable chronological cursor.
type Listing struct {
	Orders []Summary `json:"orders"`
	Next   string    `json:"next"`
}

// Action binds a transition to the observed order and quote, with explicit consent.
type Action struct {
	Version      int    `json:"version"`
	QuoteID      string `json:"quote_id"`
	AcceptTerms  bool   `json:"accept_terms"`
	TermsVersion string `json:"terms_version"`
	Message      string `json:"message"`
}

// Revision replaces unaccepted ordinary choices, superseding any prior quote.
type Revision struct {
	Version    int             `json:"version"`
	Answers    catalog.Answers `json:"answers"`
	CouponCode string          `json:"coupon_code"`
}

// Event is private to the order but always customer-visible, never an internal note.
type Event struct {
	ID        string `json:"id"`
	Version   int    `json:"version"`
	Action    string `json:"action"`
	Message   string `json:"message"`
	ActorRole string `json:"actor_role"`
	// ActorKind and ActorLabel say who acted without exposing staff identity.
	ActorKind  string `json:"actor_kind"`
	ActorLabel string `json:"actor_label"`
	// FromState and ToState are derived, and absent when replay cannot settle them.
	FromState string    `json:"from_state,omitempty"`
	ToState   string    `json:"to_state,omitempty"`
	CreatedAt time.Time `json:"created_at"`
}

func validateQuote(input QuoteInput, now time.Time) error {
	if len(input.PreviewHash) > 128 {
		return invalid("preview_hash", "Preview is invalid. Review the quote again.")
	}
	if !moneyPattern.MatchString(input.AmountMinor) || !slices.Contains([]string{"USD", "EUR", "GBP"}, input.Currency) {
		return invalid("amount_minor", "Choose a supported currency and a positive whole-minor-unit amount.")
	}
	if !text(input.Scope, 1, 4000) || !text(input.Reason, 1, 2000) {
		return invalid("scope", "Provide bounded customer-visible scope and an explanation for this quote.")
	}
	if input.DeliveryMinHours < 1 || input.DeliveryMaxHours < input.DeliveryMinHours || input.DeliveryMaxHours > 8760 {
		return invalid("delivery", "Provide an ordered delivery estimate of 1–8,760 hours.")
	}
	if !input.ExpiresAt.After(now.Add(5*time.Minute)) || input.ExpiresAt.After(now.Add(7*24*time.Hour)) {
		return invalid("expires_at", "Quote expiry must be more than five minutes and at most seven days from now.")
	}
	if len(input.Lines) > 20 {
		return invalid("lines", "At most 20 quoted line items are supported.")
	}
	if len(input.Lines) > 0 {
		sum := new(big.Int)
		keys := map[string]bool{}
		for _, line := range input.Lines {
			if !text(line.Key, 1, 48) || line.Key == "coupon" || keys[line.Key] || !text(line.Label, 1, 120) || !linePattern.MatchString(line.AmountMinor) {
				return invalid("lines", "Provide unique labeled whole-minor-unit line items.")
			}
			keys[line.Key] = true
			n, ok := new(big.Int).SetString(line.AmountMinor, 10)
			if !ok {
				return invalid("lines", "Invalid line amount.")
			}
			sum.Add(sum, n)
		}
		if sum.String() != input.AmountMinor {
			return invalid("lines", "Line items must exactly sum to the pre-discount quoted amount.")
		}
	}
	return nil
}

// Customer removes staff-only discount attribution from a commercial snapshot.
func (c Commercial) Customer() Commercial {
	c.PriceAdjustment = c.PriceAdjustment.Customer()
	return c
}

// Customer removes staff-only discount attribution from an order detail.
func (d Detail) Customer() Detail {
	d.Buyer = nil
	if d.Quote != nil {
		quote := *d.Quote
		quote.Data = quote.Data.Customer()
		d.Quote = &quote
	}
	if d.Contract != nil {
		contract := *d.Contract
		contract.Data = contract.Data.Customer()
		d.Contract = &contract
	}
	return d
}
