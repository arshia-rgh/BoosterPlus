package suppliers

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"regexp"
	"slices"
	"strconv"
	"strings"
)

var automaticDiamondName = regexp.MustCompile(`^([1-9][0-9]{0,6})(?: \+ ([1-9][0-9]{0,6}))? Diamonds$`)
var automaticDiamondSKU = regexp.MustCompile(`^[1-9][0-9]{0,6}$`)

// These category IDs and their semantics were observed in the providers'
// read-only MLBB catalogs. New categories are exceptions, not inferred games.
var automaticMLBBRegions = map[string][2]string{
	"global": {"GLOBAL", "Global"}, "indonesia": {"ID", "Indonesia"},
	"brazil": {"BR", "Brazil"}, "russia": {"RU", "Russia"},
	"ru": {"RU", "Russia"}, "turkey": {"TR", "Turkey"}, "turkiye": {"TR", "Turkey"}, "türkiye": {"TR", "Turkey"},
	"united-states": {"US", "United States"}, "united_states": {"US", "United States"},
	"philippines": {"PH", "Philippines"}, "sgmy": {"MY,SG", "Singapore / Malaysia"},
	"singapore": {"SG", "Singapore"}, "malaysia": {"MY", "Malaysia"},
}

func automaticMLBBIdentity(connection Connection, product Product, offer Offer) (region, label, family, title string, units Decimal, conditions []string, err error) {
	conditions = []string{}
	var part, sku string
	switch connection {
	case NexusProduction, NexusSandbox:
		pieces := strings.Split(product.ID, ":")
		if len(pieces) != 3 || pieces[0] != "mlbb" || product.GameID != "mlbb" || product.CategoryID != "mlbb:"+pieces[1] || product.Source != nil || offer.ID != "default" || product.Description != "" || offer.Instruction != "" {
			err = ErrEvidence
			return
		}
		sku = pieces[2]
		part, err = automaticNexusRegion(pieces[1])
	case FazerProduction:
		if !automaticFazerIdentity(product, offer) {
			err = ErrEvidence
			return
		}
		sku = product.Source.OfferID
		part = strings.TrimPrefix(product.Source.CategoryID, "mobile_legends_")
		if product.Source.CategoryID == "mobile_legends_voucher_global" {
			part = "global"
		}
	case VendoriaTest, VendoriaProduction:
		// Vendoria has no reviewed automatic product-equivalence recipe.
		err = ErrEvidence
	default:
		err = ErrEvidence
	}
	if err != nil {
		return
	}
	known, ok := automaticMLBBRegions[part]
	if !ok {
		err = ErrEvidence
		return
	}
	region, label = known[0], known[1]
	family, title, units, err = automaticMLBBBenefit(connection, product, sku)
	if err != nil {
		return
	}
	if connection == FazerProduction {
		conditions, err = automaticFazerConditions(product, offer, region, title)
	} else {
		conditions, err = automaticNexusConditions(product.Region, region)
	}
	return
}

func automaticNexusRegion(category string) (string, error) {
	if category == "diamonds-ru-code" {
		return "ru", nil
	}
	for _, prefix := range []string{"diamonds-", "pass-", "packs-", "other-"} {
		if strings.HasPrefix(category, prefix) {
			region := strings.TrimPrefix(category, prefix)
			if _, ok := automaticMLBBRegions[region]; ok {
				return region, nil
			}
		}
	}
	return "", ErrEvidence
}

func automaticFazerIdentity(product Product, offer Offer) bool {
	source := product.Source
	if source == nil || !strings.HasPrefix(source.CategoryID, "mobile_legends_") || !sourceID(source.CategoryID) || !sourceID(source.OfferID) || offer.ID != source.OfferID || (source.Family != "topup" && source.Family != "gift_card") {
		return false
	}
	if (source.Family == "gift_card") != (source.CategoryID == "mobile_legends_voucher_global") || product.Kind != source.Family {
		return false
	}
	key := func(parts ...string) string {
		raw, e := json.Marshal(parts)
		if e != nil {
			return ""
		}
		sum := sha256.Sum256(raw)
		return "fzr:" + hex.EncodeToString(sum[:])
	}
	category := key(source.Family, source.CategoryID)
	return product.ID == key(source.Family, source.CategoryID, source.OfferID) && product.CategoryID == category && product.GameID == category
}

func automaticMLBBBenefit(connection Connection, product Product, sku string) (family, title string, units Decimal, err error) {
	name := strings.ReplaceAll(strings.TrimSpace(product.Name), ",", "")
	match := automaticDiamondName.FindStringSubmatch(name)
	if match != nil {
		base, e := strconv.Atoi(match[1])
		if e != nil {
			return "", "", "", ErrEvidence
		}
		bonus := 0
		if match[2] != "" {
			bonus, e = strconv.Atoi(match[2])
			if e != nil {
				return "", "", "", ErrEvidence
			}
		}
		total := strconv.Itoa(base + bonus)
		if connection == FazerProduction {
			want := match[1] + "_diamonds"
			if match[2] != "" {
				want = match[1] + "_" + match[2] + "_diamonds"
			}
			if sku != want {
				return "", "", "", ErrEvidence
			}
		} else if !automaticDiamondSKU.MatchString(sku) || sku != total {
			return "", "", "", ErrEvidence
		}
		family = "diamonds"
		if product.Kind == "cdkey" || product.Kind == "gift_card" {
			family = "diamond-code"
		} else if product.Kind != "topup" {
			return "", "", "", ErrEvidence
		}
		return family, total + " Diamonds", Decimal(total), nil
	}
	if product.Kind != "topup" {
		return "", "", "", ErrEvidence
	}
	// First-recharge offers deliberately do not enter the normal diamond path:
	// names such as 50+5 can actually describe a conditional 50+50 benefit.
	// An explicit recipe for those bonus semantics is required before publishing.
	lower := strings.ToLower(name)
	native := strings.ReplaceAll(sku, "_", "-")
	switch lower {
	case "weekly", "weekly pass", "weekly diamond pass":
		if !slices.Contains([]string{"weekly", "weekly-pass", "weekly-diamond", "weekly-diamond-pass"}, native) {
			return "", "", "", ErrEvidence
		}
		// Owner (30 October 2026): Nexus sells two different weekly products,
		// `weekly-diamond` (Weekly Diamond Pass) and `weekly` (Weekly Pass).
		// FazerCards' Weekly Pass is the Weekly Diamond Pass.
		if connection != FazerProduction && (native == "weekly" || native == "weekly-pass") {
			return "weekly-pass", "Weekly Pass", "1", nil
		}
		return "weekly-diamond-pass", "Weekly Diamond Pass", "1", nil
	case "twilight", "twilight pass":
		if native != "twilight" && native != "twilight-pass" {
			return "", "", "", ErrEvidence
		}
		return "twilight-pass", "Twilight Pass", "1", nil
	case "weekly elite pack", "monthly elite pack":
		if native != strings.ReplaceAll(lower, " ", "-") {
			return "", "", "", ErrEvidence
		}
		return native, name, "1", nil
	default:
		return "", "", "", ErrEvidence
	}
}

func automaticNexusConditions(value Region, region string) ([]string, error) {
	conditions := []string{}
	if (value.PolicyKind == "allow" || value.PolicyKind == "deny") != (len(value.PolicyCountries) > 0) {
		return nil, ErrEvidence
	}
	if len(value.Regions) != 0 || value.Global && region != "GLOBAL" {
		return nil, ErrEvidence
	}
	for _, item := range []struct {
		prefix string
		values []string
	}{{"allowed-countries:", value.Countries}, {"excluded-countries:", value.ExcludedCountries}, {"policy-countries:", value.PolicyCountries}} {
		if len(item.values) == 0 {
			continue
		}
		countries, e := automaticCountries(item.values)
		if e != nil {
			return nil, e
		}
		// An explicit allowed country list matching the category adds no new
		// restriction; retain every narrower/different list in the identity.
		if item.prefix == "allowed-countries:" && countries == region {
			continue
		}
		conditions = append(conditions, item.prefix+countries)
	}
	if value.PolicyKind != "" && value.PolicyKind != "worldwide" {
		if !slices.Contains([]string{"allow", "deny"}, value.PolicyKind) {
			return nil, ErrEvidence
		}
		conditions = append(conditions, "country-policy:"+value.PolicyKind)
	}
	if value.PolicyKind == "worldwide" && region != "GLOBAL" {
		return nil, ErrEvidence
	}
	slices.Sort(conditions)
	return conditions, nil
}

func automaticCountries(values []string) (string, error) {
	copyValues := slices.Clone(values)
	for _, value := range copyValues {
		if len(value) != 2 || value[0] < 'A' || value[0] > 'Z' || value[1] < 'A' || value[1] > 'Z' {
			return "", ErrEvidence
		}
	}
	slices.Sort(copyValues)
	copyValues = slices.Compact(copyValues)
	return strings.Join(copyValues, ","), nil
}

const automaticFazerGlobalNote = "Region: Global\nMobile Legends top-up.\nNot available for Indonesia and BR regions.\n\nThe following packs are not available for MY/SG/PH/ID/RU regions:\n78+8, 156+16, 234+23, 625+81, 1860+335, 3099+589, 4649+883, 7740+1548 Diamonds, Weekly Pass.\n\nFirst Top-Up Bonus:\n50+5 → 50+50\n150+15 → 150+150\n250+25 → 250+250\n500+65 → 500+500"

func automaticFazerConditions(product Product, offer Offer, region, title string) ([]string, error) {
	if product.Source == nil || product.Description != offer.Instruction {
		return nil, ErrEvidence
	}
	note := strings.ReplaceAll(strings.TrimSpace(product.Description), "\r\n", "\n")
	if product.Source.Family == "gift_card" {
		if note != "Region: Global\nMobile Legends: Bang Bang diamond vouchers (codes).\nNot a direct top-up — redeem the code in the in-game shop." {
			return nil, ErrEvidence
		}
		// Supplier support corrected this category's catalog note after the
		// controlled Brazil voucher was rejected (30 October 2026). These are
		// account-registration exclusions, not direct top-up restrictions.
		return []string{"excluded-countries:BR,ID,MY,PH,RU,SG", "redemption:mlbb-official-redeem"}, nil
	}
	if region == "GLOBAL" {
		if note != automaticFazerGlobalNote {
			return nil, ErrEvidence
		}
		excluded := "BR,ID"
		if slices.Contains([]string{"86 Diamonds", "172 Diamonds", "257 Diamonds", "706 Diamonds", "2195 Diamonds", "3688 Diamonds", "5532 Diamonds", "9288 Diamonds", "Weekly Diamond Pass"}, title) {
			excluded = "BR,ID,MY,PH,RU,SG"
		}
		return []string{"excluded-countries:" + excluded}, nil
	}
	wanted := "Region: " + region + "\nMobile Legends top-up.\n"
	if region != "RU" {
		wanted += "Enter your Player ID and Server ID before placing the order.\n"
	}
	wanted += "Diamonds are delivered directly to your account after the order is placed."
	if note != wanted {
		return nil, ErrEvidence
	}
	return []string{}, nil
}
