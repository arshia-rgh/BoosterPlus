package suppliers

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"slices"
	"strings"
)

// regionAliases maps reviewed spellings and country codes to one canonical
// region code. It never merges different countries or Global with a country.
var regionAliases = map[string]string{
	"GLOBAL": "GLOBAL", "WORLDWIDE": "GLOBAL",
	"ID": "ID", "INDONESIA": "ID",
	"BR": "BR", "BRAZIL": "BR", "BRASIL": "BR",
	"RU": "RU", "RUSSIA": "RU",
	"TR": "TR", "TURKEY": "TR", "TURKIYE": "TR", "TÜRKIYE": "TR",
	"US": "US", "USA": "US", "UNITED STATES": "US", "UNITED-STATES": "US", "UNITED_STATES": "US",
	"PH": "PH", "PHILIPPINES": "PH",
	"SG": "SG", "SINGAPORE": "SG",
	"MY": "MY", "MALAYSIA": "MY",
}

// NormalizeRegion returns the canonical region code used for public identity.
// Comma-separated multi-country regions are normalized per member and sorted,
// so "SG,MY" and "Malaysia,Singapore" agree. Unknown values are only trimmed
// and upper-cased; they remain distinct rather than guessed.
func NormalizeRegion(value string) string {
	parts := strings.Split(value, ",")
	out := make([]string, 0, len(parts))
	for _, part := range parts {
		key := strings.ToUpper(strings.TrimSpace(part))
		if known, ok := regionAliases[key]; ok {
			key = known
		}
		if key != "" {
			out = append(out, key)
		}
	}
	slices.Sort(out)
	return strings.Join(slices.Compact(out), ",")
}

// PublicIdentityKey identifies one customer-facing product: game and edition,
// guaranteed benefit and units, normalized region and delivery method.
// Offer-specific eligibility conditions are deliberately excluded; they stay on
// each private offer mapping and are enforced by OfferEligible during routing.
// Supplier, price, artwork, wording and import identifiers never participate.
func PublicIdentityKey(value ProductIdentity) (string, error) {
	if _, err := IdentityDigest(value); err != nil {
		return "", err
	}
	units, err := Canonical(value.Units)
	if err != nil {
		return "", err
	}
	raw, err := json.Marshal(struct {
		GameID   string  `json:"game_id"`
		Edition  string  `json:"edition"`
		Benefit  string  `json:"benefit"`
		Units    Decimal `json:"units"`
		Region   string  `json:"region"`
		Delivery string  `json:"delivery"`
	}{value.GameID, fold(value.Edition), fold(value.Benefit), units, NormalizeRegion(value.Region), value.Delivery})
	if err != nil {
		return "", ErrInvalid
	}
	digest := sha256.Sum256(append([]byte("playora-public-identity:v1\n"), raw...))
	return hex.EncodeToString(digest[:]), nil
}

// fold ignores case and spacing differences in reviewed text fields.
func fold(value string) string {
	return strings.ToLower(strings.Join(strings.Fields(value), " "))
}

// SamePublicIdentity reports whether two reviewed identities are one public product.
func SamePublicIdentity(a, b ProductIdentity) bool {
	x, errA := PublicIdentityKey(a)
	y, errB := PublicIdentityKey(b)
	return errA == nil && errB == nil && x == y
}

// CommonConditions returns the restrictions shared by every offer. Only these
// may be presented as the public product's terms: a restriction that applies
// to one offer must never make the whole product appear restricted, and an
// unrestricted public product must never route to a restricted offer.
func CommonConditions(identities []ProductIdentity) []string {
	if len(identities) == 0 {
		return []string{}
	}
	common := slices.Clone(identities[0].Conditions)
	for _, identity := range identities[1:] {
		common = slices.DeleteFunc(common, func(condition string) bool { return !slices.Contains(identity.Conditions, condition) })
	}
	slices.Sort(common)
	if common == nil {
		return []string{}
	}
	return slices.Compact(common)
}

// OfferEligible requires every restriction of the private offer to be part of
// the public terms the customer accepted. PLAYORA does not collect the account
// facts (such as registration country) that would prove eligibility for any
// additional restriction, so such an offer is never selected automatically.
func OfferEligible(public ProductIdentity, offer ProductIdentity) bool {
	if !SamePublicIdentity(public, offer) {
		return false
	}
	for _, condition := range offer.Conditions {
		if !slices.Contains(public.Conditions, condition) {
			return false
		}
	}
	return true
}

// conditionsBacked requires each public restriction to be true for every offer.
func conditionsBacked(public ProductIdentity, offer ProductIdentity) bool {
	for _, condition := range public.Conditions {
		if !slices.Contains(offer.Conditions, condition) {
			return false
		}
	}
	return true
}

// SourceRef is one exact private supplier offer.
type SourceRef struct {
	Connection Connection
	MerchantID string
	ProductID  string
	OfferID    string
}

// RoutingSources lists the exact offers a routing definition links.
func RoutingSources(value RoutingDefinition) []SourceRef {
	out := make([]SourceRef, 0, len(value.Candidates))
	for _, candidate := range value.Candidates {
		binding := candidate.Mapping.Binding
		out = append(out, SourceRef{binding.Connection, binding.MerchantID, binding.Product.ID, binding.OfferID})
	}
	return out
}

// ListingSources lists the single offer of a legacy listing binding.
func ListingSources(value ListingBinding) []SourceRef {
	return []SourceRef{{value.Connection, value.MerchantID, value.Product.ID, value.OfferID}}
}

// DistinctSupplierProducts reports whether two offer sets with the same public
// identity key are nevertheless different products. A supplier never lists
// one product twice, so two different offers from the same supplier account
// are different products even when the reviewed recipe gives them the same
// benefit, amount, region and delivery. Sets that share an exact offer are the
// same product.
func DistinctSupplierProducts(a, b []SourceRef) bool {
	distinct := false
	for _, x := range a {
		for _, y := range b {
			if x == y {
				return false
			}
			if x.Connection == y.Connection && x.MerchantID == y.MerchantID {
				distinct = true
			}
		}
	}
	return distinct
}

// SingleOfferPerSupplier requires every linked offer to come from a different
// supplier account: two offers of one supplier are two different products and
// never one public listing. Historical snapshots are not revalidated.
func SingleOfferPerSupplier(value RoutingDefinition) error {
	seen := map[[2]string]bool{}
	for _, source := range RoutingSources(value) {
		key := [2]string{string(source.Connection), source.MerchantID}
		if seen[key] {
			return ErrInvalid
		}
		seen[key] = true
	}
	return nil
}

// SingleSource requires exactly one linked offer (owner, 30 October 2026: one
// product has one provider). New definitions use it; quotes for releases made
// before the rule still accept SingleOfferPerSupplier, and historical
// snapshots are not revalidated.
func SingleSource(value RoutingDefinition) error {
	if len(value.Candidates) != 1 {
		return ErrInvalid
	}
	return nil
}

// ProviderIdentityKey scopes a public identity to the providers that sell it.
// Owner (30 October 2026): listings of different providers are always
// different products, so uniqueness is only enforced within one provider.
// A listing linking several providers (only possible before the one-provider
// rule) gets its own combined scope.
func ProviderIdentityKey(value ProductIdentity, sources []SourceRef) (string, error) {
	public, err := PublicIdentityKey(value)
	if err != nil || len(sources) == 0 {
		return "", ErrInvalid
	}
	providers := make([]string, 0, len(sources))
	for _, source := range sources {
		providers = append(providers, string(source.Connection))
	}
	slices.Sort(providers)
	digest := sha256.Sum256([]byte("playora-provider-identity:v1\n" + public + "\n" + strings.Join(slices.Compact(providers), ",")))
	return hex.EncodeToString(digest[:]), nil
}
