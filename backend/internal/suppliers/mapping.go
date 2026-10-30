package suppliers

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"math/big"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"
)

// ProductIdentity is the explicitly reviewed benefit, not a fuzzy title match.
// Conditions include bonus eligibility, exclusions and redemption restrictions.
// These are private matching facts; public wording remains staff-authored.
type ProductIdentity struct {
	GameID     string   `json:"game_id"`
	Edition    string   `json:"edition"`
	Benefit    string   `json:"benefit"`
	Units      Decimal  `json:"units"`
	Region     string   `json:"region"`
	Delivery   string   `json:"delivery"`
	Conditions []string `json:"conditions"`
}

// InputMapping renames an approved canonical field without transforming values.
// Recipient values belong only in the encrypted order vault, never this record.
type InputMapping struct {
	FieldID         string `json:"field_id"`
	ProviderFieldID string `json:"provider_field_id"`
}

// OfferMapping is an immutable reviewed link revision. Import snapshots never
// silently rewrite it, and changing a link never redirects an accepted order.
type OfferMapping struct {
	Identity ProductIdentity `json:"identity"`
	Binding  ListingBinding  `json:"binding"`
	Inputs   []InputMapping  `json:"inputs"`
}

// RoutingCandidate captures one exact approved link at quote acceptance.
type RoutingCandidate struct {
	LinkID     string       `json:"link_id"`
	Revision   int          `json:"revision"`
	Preference int          `json:"preference"`
	Mapping    OfferMapping `json:"mapping"`
}

// RoutingDefinition is copied from the reviewed draft into an immutable shop
// publication. Later linking does not change that publication's candidates.
type RoutingDefinition struct {
	Identity      ProductIdentity             `json:"identity"`
	Fields        []Field                     `json:"fields"`
	Candidates    []RoutingCandidate          `json:"candidates"`
	MarkupBPS     int                         `json:"markup_bps"`
	OverrideMinor string                      `json:"override_minor"`
	Pricing       *RoutingPublicationEvidence `json:"pricing,omitempty"`
}

// RoutingSnapshot is private, immutable commercial evidence for a paid routing
// obligation. It contains no chosen provider, plaintext inputs or payment proof.
type RoutingSnapshot struct {
	Version       int                `json:"version"`
	Identity      ProductIdentity    `json:"identity"`
	Fields        []Field            `json:"fields"`
	Candidates    []RoutingCandidate `json:"candidates"`
	Quantity      Decimal            `json:"quantity"`
	MaximumCost   Decimal            `json:"maximum_cost"`
	HighestCost   Decimal            `json:"highest_cost"`
	AmountMinor   string             `json:"amount_minor"`
	OriginalMinor string             `json:"original_minor"`
	Discount      map[string]any     `json:"discount,omitempty"`
	CapturedAt    time.Time          `json:"captured_at"`
	Observations  []Observation      `json:"observations"`
	MarkupBPS     int                `json:"markup_bps"`
	OverrideMinor string             `json:"override_minor"`
}

// RouteSelection records a decision once; it is never a fallback priority list.
// All observations are private, input-free evidence of the comparison performed.
type RouteSelection struct {
	CandidateID string        `json:"candidate_id"`
	Revision    int           `json:"revision"`
	Reason      string        `json:"reason"`
	Chosen      Observation   `json:"chosen"`
	Compared    []Observation `json:"compared"`
}

// IdentityDigest deliberately requires exact reviewed offer facts, including
// eligibility conditions. Sorting conditions makes their display order
// irrelevant. Public product grouping uses PublicIdentityKey instead.
func IdentityDigest(value ProductIdentity) (string, error) {
	id, err := uuid.Parse(value.GameID)
	units, unitErr := value.Units.Rational()
	if err != nil || id == uuid.Nil || id.String() != value.GameID || unitErr != nil || units.Sign() <= 0 || !plain(value.Edition, 1, 120) || !plain(value.Benefit, 1, 120) || !plain(value.Region, 1, 120) || !slices.Contains([]string{"id", "code", "account"}, value.Delivery) || len(value.Conditions) > 32 {
		return "", ErrInvalid
	}
	value.Conditions = append([]string{}, value.Conditions...)
	seen := map[string]bool{}
	for _, condition := range value.Conditions {
		if !plain(condition, 1, 1000) || strings.TrimSpace(condition) != condition || seen[condition] {
			return "", ErrInvalid
		}
		seen[condition] = true
	}
	slices.Sort(value.Conditions)
	// Decimal textual precision is irrelevant to the guaranteed unit count.
	value.Units, err = Canonical(value.Units)
	if err != nil {
		return "", err
	}
	raw, err := json.Marshal(value)
	if err != nil {
		return "", ErrInvalid
	}
	digest := sha256.Sum256(raw)
	return hex.EncodeToString(digest[:]), nil
}

func mappedOffer(mapping OfferMapping) (Offer, error) {
	binding := mapping.Binding
	if !ValidMerchantIdentity(binding.Connection, binding.MerchantID) || !sourceID(binding.Product.ID) || !sourceID(binding.OfferID) || len(binding.Product.ReviewIssues) != 0 {
		return Offer{}, ErrInvalid
	}
	var result Offer
	count := 0
	for _, offer := range binding.Product.Offers {
		if offer.ID == binding.OfferID {
			result = offer
			count++
		}
	}
	if count != 1 || len(result.ReviewIssues) != 0 {
		return Offer{}, ErrInvalid
	}
	return result, nil
}

// ValidateMapping checks a bijection between reviewed fields and supplier inputs.
// Canonical text can carry a numeric identifier without changing its bytes. Both
// providers' individual constraints are applied to actual inputs by MapInputs.
func ValidateMapping(mapping OfferMapping, fields []Field) error {
	if _, err := IdentityDigest(mapping.Identity); err != nil {
		return err
	}
	offer, err := mappedOffer(mapping)
	if err != nil || len(fields) > 64 || len(mapping.Inputs) != len(fields) || len(fields) != len(offer.Fields) {
		return ErrInvalid
	}
	canonical := map[string]Field{}
	for _, field := range fields {
		if validateMappedField(field) != nil || canonical[field.ID].ID != "" {
			return ErrInvalid
		}
		canonical[field.ID] = field
	}
	provider := map[string]Field{}
	for _, field := range offer.Fields {
		if validateMappedField(field) != nil || provider[field.ID].ID != "" {
			return ErrInvalid
		}
		provider[field.ID] = field
	}
	used := map[string]bool{}
	for _, input := range mapping.Inputs {
		from, ok := canonical[input.FieldID]
		to, found := provider[input.ProviderFieldID]
		compatible := from.Kind == to.Kind || from.Kind == "text" && to.Kind == "number"
		if !ok || !found || used[input.FieldID] || !compatible || to.Required && !from.Required || to.Secret && !from.Secret {
			return ErrInvalid
		}
		used[input.FieldID] = true
		delete(provider, input.ProviderFieldID)
	}
	return nil
}

// MapInputs validates both schemas and only renames explicitly approved fields.
// Callers must clear/discard the returned private values after use.
func MapInputs(mapping OfferMapping, fields []Field, values map[string]string) (map[string]string, error) {
	if ValidateMapping(mapping, fields) != nil || ValidateFields(fields, values) != nil {
		return nil, ErrInvalid
	}
	out := make(map[string]string, len(values))
	for _, field := range mapping.Inputs {
		if value, ok := values[field.FieldID]; ok {
			out[field.ProviderFieldID] = value
		}
	}
	offer, err := mappedOffer(mapping)
	if err != nil || ValidateFields(offer.Fields, out) != nil {
		return nil, ErrInvalid
	}
	return out, nil
}

// ValidateRoutingDefinition rejects implicit equivalence, unbacked public
// restrictions and duplicate source tuples. Availability and current price are
// checked separately with fresh reads.
func ValidateRoutingDefinition(value RoutingDefinition) error {
	digest, err := PublicIdentityKey(value.Identity)
	if err != nil || len(value.Candidates) < 1 || len(value.Candidates) > 16 || value.MarkupBPS < 0 || value.MarkupBPS > 100000 || value.OverrideMinor != "" && !minorPattern.MatchString(value.OverrideMinor) {
		return ErrInvalid
	}
	links := map[string]bool{}
	sources := map[[4]string]bool{}
	for _, candidate := range value.Candidates {
		id, idErr := uuid.Parse(candidate.LinkID)
		if idErr != nil || id == uuid.Nil || id.String() != candidate.LinkID || links[candidate.LinkID] || candidate.Revision < 1 || candidate.Preference < 0 || candidate.Preference > 1000 {
			return ErrInvalid
		}
		links[candidate.LinkID] = true
		mapping := candidate.Mapping
		// One public product may link differently restricted offers. Each offer
		// keeps its own exact identity; the public terms may only state
		// restrictions every offer shares (see OfferEligible for routing).
		other, identityErr := PublicIdentityKey(mapping.Identity)
		if identityErr != nil || other != digest || !conditionsBacked(value.Identity, mapping.Identity) || ValidateMapping(mapping, value.Fields) != nil {
			return ErrInvalid
		}
		key := [4]string{string(mapping.Binding.Connection), mapping.Binding.MerchantID, mapping.Binding.Product.ID, mapping.Binding.OfferID}
		if sources[key] {
			return ErrInvalid
		}
		sources[key] = true
	}
	if value.Pricing != nil {
		if _, err := PublicationComparison(value); err != nil && !errors.Is(err, ErrNoEligibleOffer) {
			return ErrInvalid
		}
	}
	return nil
}

// ValidateRoutingSnapshot checks captured commercial limits without granting
// payment or supplier execution. It is not a replacement for paid-order checks.
func ValidateRoutingSnapshot(value RoutingSnapshot) error {
	definition := RoutingDefinition{Identity: value.Identity, Fields: value.Fields, Candidates: value.Candidates, MarkupBPS: value.MarkupBPS, OverrideMinor: value.OverrideMinor}
	if value.Version != 1 || ValidateRoutingDefinition(definition) != nil || !minorPattern.MatchString(value.AmountMinor) || !minorPattern.MatchString(value.OriginalMinor) {
		return ErrInvalid
	}
	limit, err := value.MaximumCost.Rational()
	basis, basisErr := value.HighestCost.Rational()
	amount, amountOK := new(big.Int).SetString(value.AmountMinor, 10)
	original, originalOK := new(big.Int).SetString(value.OriginalMinor, 10)
	if err != nil || basisErr != nil || limit.Sign() <= 0 || basis.Sign() <= 0 || !amountOK || !originalOK || amount.Sign() <= 0 || original.Cmp(amount) < 0 {
		return ErrInvalid
	}
	payable := new(big.Rat).SetFrac(amount, big.NewInt(100))
	if limit.Cmp(payable) > 0 || basis.Cmp(payable) > 0 {
		return ErrInvalid
	}
	if validateCapturedPricing(value) != nil {
		return ErrInvalid
	}
	for _, candidate := range value.Candidates {
		offer, offerErr := mappedOffer(candidate.Mapping)
		if offerErr != nil || ValidateQuantity(offer.Quantity, value.Quantity) != nil {
			return ErrInvalid
		}
	}
	return nil
}
