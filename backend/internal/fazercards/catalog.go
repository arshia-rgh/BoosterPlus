package fazercards

import (
	"context"
	"encoding/json"
	"net/url"
	"strings"
	"unicode/utf8"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// Kind keeps direct top-ups separate from delivered redemption codes.
type Kind string

// Supported read-only catalog families. Other families require explicit mapping.
const (
	TopUp    Kind = "topup"
	GiftCard Kind = "gift_card"
)

func (k Kind) path() string {
	switch k {
	case TopUp:
		return "/topups"
	case GiftCard:
		return "/giftcards"
	default:
		return ""
	}
}

// Category preserves supplier identifiers and untrusted editorial metadata.
type Category struct {
	ID       string  `json:"category_id"`
	Name     string  `json:"name"`
	Note     string  `json:"note"`
	ImageURL *string `json:"imageurl"`
}

type categoryPage struct {
	Kind  Kind       `json:"kind"`
	Items []Category `json:"items"`
	Meta  *struct {
		Total *int    `json:"total"`
		Limit int     `json:"limit"`
		Next  *string `json:"next_cursor"`
		More  *bool   `json:"has_more"`
	} `json:"meta"`
}

func plain(value string, minimum, maximum int) bool {
	return utf8.ValidString(value) && len(strings.TrimSpace(value)) >= minimum && len(value) <= maximum && !strings.ContainsRune(value, 0)
}

func validCategory(item Category) bool {
	return sourceID(item.ID) && plain(item.Name, 1, 500) && plain(item.Note, 0, 20000) && (item.ImageURL == nil || plain(*item.ImageURL, 0, 2048))
}

func sourceID(value string) bool {
	return plain(value, 1, 240) && !strings.ContainsAny(value, " \r\n\t?#/\\") && value != "__proto__" && value != "constructor" && value != "prototype"
}

// Categories validates every page before returning a discovery result. The API
// does not provide a snapshot revision, so an absent item still requires an exact
// recovery read before it can become authoritative product-removal evidence.
func (c *Client) Categories(ctx context.Context, kind Kind) ([]Category, error) {
	if kind.path() == "" {
		return nil, ErrInvalid
	}
	if err := c.verifyEnrolledAccount(ctx); err != nil {
		return nil, err
	}
	query := url.Values{"limit": {"500"}, "include_ui": {"1"}}
	items := []Category{}
	seen, cursors := map[string]bool{}, map[string]bool{}
	total := -1
	for page := 0; page < 100; page++ {
		var body categoryPage
		if err := c.read(ctx, kind.path(), query, &body); err != nil {
			return nil, err
		}
		if body.Kind != kind || body.Items == nil || body.Meta == nil || body.Meta.Total == nil || body.Meta.More == nil || body.Meta.Limit < 1 || body.Meta.Limit > 500 || len(body.Items) > body.Meta.Limit {
			return nil, ErrEvidence
		}
		if total < 0 {
			total = *body.Meta.Total
		}
		if total < 0 || total > 20000 || total != *body.Meta.Total {
			return nil, ErrEvidence
		}
		for _, item := range body.Items {
			if !validCategory(item) || seen[item.ID] {
				return nil, ErrEvidence
			}
			seen[item.ID] = true
			items = append(items, item)
		}
		if len(items) > total {
			return nil, ErrEvidence
		}
		if !*body.Meta.More {
			if len(items) != total || body.Meta.Next != nil && *body.Meta.Next != "" {
				return nil, ErrEvidence
			}
			return items, nil
		}
		if body.Meta.Next == nil || !plain(*body.Meta.Next, 1, 2048) || cursors[*body.Meta.Next] || len(body.Items) == 0 {
			return nil, ErrEvidence
		}
		cursors[*body.Meta.Next] = true
		query.Set("cursor", *body.Meta.Next)
	}
	return nil, ErrEvidence
}

// TopUpOffer uses category+ID as its identity. A null ID is retained for review.
type TopUpOffer struct {
	ID   *string           `json:"offer_id"`
	Name string            `json:"name"`
	Cost suppliers.Decimal `json:"price_usd"`
}

// TopUpOffers retains raw field descriptors privately until their semantics have
// been reviewed. Supplier-provided HTML or scripts are never executed.
type TopUpOffers struct {
	Category
	Kind   Kind              `json:"kind"`
	Offers []TopUpOffer      `json:"offers"`
	Fields []json.RawMessage `json:"fields"`
}

// TopUpOffers fetches one exact category, preserving all offers and conditions.
func (c *Client) TopUpOffers(ctx context.Context, id string) (TopUpOffers, error) {
	if !sourceID(id) {
		return TopUpOffers{}, ErrInvalid
	}
	if err := c.verifyEnrolledAccount(ctx); err != nil {
		return TopUpOffers{}, err
	}
	var result TopUpOffers
	if err := c.read(ctx, "/topups/offers", url.Values{"category_id": {id}, "include_ui": {"1"}}, &result); err != nil {
		return TopUpOffers{}, err
	}
	if result.Kind != TopUp || result.ID != id || !validCategory(result.Category) || result.Offers == nil || len(result.Offers) > 10000 || result.Fields == nil || len(result.Fields) > 64 {
		return TopUpOffers{}, ErrEvidence
	}
	seen := map[string]bool{}
	for _, offer := range result.Offers {
		if _, err := offer.Cost.Rational(); err != nil || !plain(offer.Name, 1, 500) {
			return TopUpOffers{}, ErrEvidence
		}
		if offer.ID != nil {
			if !sourceID(*offer.ID) || seen[*offer.ID] {
				return TopUpOffers{}, ErrEvidence
			}
			seen[*offer.ID] = true
		}
	}
	fields := map[string]bool{}
	for _, raw := range result.Fields {
		var field struct {
			Key   string `json:"key"`
			Label string `json:"label"`
			Type  string `json:"type"`
		}
		if len(raw) > 16384 || suppliers.DecodeEvidenceJSON(raw, &field) != nil || !sourceID(field.Key) || fields[field.Key] || !plain(field.Label, 1, 500) || !plain(field.Type, 1, 64) {
			return TopUpOffers{}, ErrEvidence
		}
		fields[field.Key] = true
	}
	return result, nil
}
