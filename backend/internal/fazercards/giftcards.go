package fazercards

import (
	"context"
	"net/url"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// GiftCardOffer preserves physical stock and the supplier's quantity bounds.
type GiftCardOffer struct {
	ID      *string           `json:"card_id"`
	Name    string            `json:"name"`
	Cost    suppliers.Decimal `json:"price_usd"`
	Stock   *int              `json:"stock"`
	Minimum *int              `json:"min_order_quantity"`
	Maximum *int              `json:"max_order_quantity"`
}

// GiftCards is a code-delivery category, never silently an ID top-up.
type GiftCards struct {
	Category
	Kind   Kind            `json:"kind"`
	Offers []GiftCardOffer `json:"offers"`
}

func validGiftCardBounds(offer GiftCardOffer) bool {
	if offer.Stock == nil || offer.Minimum == nil || offer.Maximum == nil || *offer.Stock < 0 || *offer.Minimum < 1 || *offer.Maximum > 1000000 {
		return false
	}
	// The live catalog uses 0/1/0 for sold-out stock/minimum/maximum.
	// Preserve that evidence without treating zero as a purchasable quantity.
	return *offer.Maximum >= *offer.Minimum || *offer.Stock == 0 && *offer.Minimum == 1 && *offer.Maximum == 0
}

// GiftCards fetches current code offers while retaining unavailable/null-ID rows.
func (c *Client) GiftCards(ctx context.Context, id string) (GiftCards, error) {
	if !sourceID(id) {
		return GiftCards{}, ErrInvalid
	}
	if err := c.verifyEnrolledAccount(ctx); err != nil {
		return GiftCards{}, err
	}
	var result GiftCards
	if err := c.read(ctx, "/giftcards/cards", url.Values{"category_id": {id}, "include_ui": {"1"}}, &result); err != nil {
		return GiftCards{}, err
	}
	if result.Kind != GiftCard || result.ID != id || !validCategory(result.Category) || result.Offers == nil || len(result.Offers) > 10000 {
		return GiftCards{}, ErrEvidence
	}
	seen := map[string]bool{}
	for _, offer := range result.Offers {
		if _, err := offer.Cost.Rational(); err != nil || !plain(offer.Name, 1, 500) || !validGiftCardBounds(offer) {
			return GiftCards{}, ErrEvidence
		}
		if offer.ID != nil {
			if !sourceID(*offer.ID) || seen[*offer.ID] {
				return GiftCards{}, ErrEvidence
			}
			seen[*offer.ID] = true
		}
	}
	return result, nil
}
