package fazercards

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"maps"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// PreparedCreate is a privately held immutable request. Build it from the saved
// selected attempt, persist its exact encoding/key/digest before any submission,
// and retain that attempt fence beyond the supplier's seven-day replay window.
// Accessors return copies; default JSON serialization reveals no recipient data.
type PreparedCreate struct {
	path     string
	body     []byte
	digest   string
	expected OrderExpectation
}

// String prevents accidental formatted logging of private request members.
func (p PreparedCreate) String() string { return "FazerCards prepared purchase (private)" }

// GoString also protects diagnostic %#v formatting.
func (p PreparedCreate) GoString() string { return p.String() }

// BuildCreateRequest encodes only documented native fields. It does not perform
// a price check, obtain a binding quote or provide a supplier-enforced cost cap.
// The caller must freshly validate the selected immutable route before sending.
func BuildCreateRequest(expected OrderExpectation) (PreparedCreate, error) {
	if !validOrderExpectation(expected) || expected.KnownID != "" || expected.KnownPublicID != "" {
		return PreparedCreate{}, ErrInvalid
	}
	expected.Recipients = maps.Clone(expected.Recipients)
	var path string
	var body []byte
	var err error
	switch expected.Kind {
	case TopUp:
		path = "/topups/order"
		body, err = json.Marshal(struct {
			CategoryID string            `json:"category_id"`
			OfferID    string            `json:"offer_id"`
			Fields     map[string]string `json:"fields"`
		}{expected.CategoryID, expected.OfferID, expected.Recipients})
	case GiftCard:
		path = "/giftcards/order"
		quantity, quantityErr := expected.Quantity.Rational()
		if quantityErr != nil || !quantity.IsInt() || !quantity.Num().IsInt64() {
			return PreparedCreate{}, ErrInvalid
		}
		body, err = json.Marshal(struct {
			CategoryID string `json:"category_id"`
			CardID     string `json:"card_id"`
			Quantity   int64  `json:"quantity"`
		}{expected.CategoryID, expected.OfferID, quantity.Num().Int64()})
	default:
		return PreparedCreate{}, ErrInvalid
	}
	if err != nil || len(body) == 0 || len(body) > 16384 {
		return PreparedCreate{}, ErrInvalid
	}
	// Include the subject and reference, not just the payload, so a saved body
	// cannot be silently reused for another merchant or purchase attempt.
	binding, err := json.Marshal([]string{"fazercards-create-v1", expected.AccountPin, expected.IdempotencyKey, path, string(body)})
	if err != nil {
		clear(body)
		return PreparedCreate{}, ErrInvalid
	}
	sum := sha256.Sum256(binding)
	clear(binding)
	return PreparedCreate{path: path, body: body, digest: hex.EncodeToString(sum[:]), expected: expected}, nil
}

// RequestBody returns a copy for encrypted attempt persistence, never logging.
func (p PreparedCreate) RequestBody() []byte { return append([]byte(nil), p.body...) }

// RequestPath identifies the fixed native operation, not an arbitrary URL.
func (p PreparedCreate) RequestPath() string { return p.path }

// IdempotencyKey returns the caller's persisted reference; no key is generated.
func (p PreparedCreate) IdempotencyKey() string { return p.expected.IdempotencyKey }

// Digest binds the exact native request to its merchant and caller reference.
func (p PreparedCreate) Digest() string { return p.digest }

func (p PreparedCreate) valid() bool {
	rebuilt, err := BuildCreateRequest(p.expected)
	if err != nil {
		return false
	}
	defer clear(rebuilt.body)
	return rebuilt.path == p.path && rebuilt.digest == p.digest && string(rebuilt.body) == string(p.body)
}

// ExpectedCost retains the final checked amount for private cost-variance
// reporting. It is not sent as a fictional cap unsupported by this supplier.
func (p PreparedCreate) ExpectedCost() suppliers.Decimal { return p.expected.ExpectedCost }
