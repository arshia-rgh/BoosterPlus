package payments

import (
	"encoding/json"
	"strconv"
	"strings"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// activityNames reads display labels from the order's immutable public snapshots.
// It never loads recipient answers, account credentials, or a current catalog.
type activityNames struct {
	service, packageKey, variantKey string
	shop, account, catalog          []byte
}

type activityCatalogNames struct {
	Configuration struct {
		Services []struct {
			Key  string `json:"key"`
			Name string `json:"name"`
		} `json:"services"`
		Packages []struct {
			Key      string `json:"key"`
			Name     string `json:"name"`
			Service  string `json:"service"`
			Variants []struct {
				Key  string `json:"key"`
				Name string `json:"name"`
			} `json:"variants"`
		} `json:"packages"`
	} `json:"configuration"`
}

func (n activityNames) boost(packageOrder bool) []string {
	var catalog activityCatalogNames
	if json.Unmarshal(n.catalog, &catalog) != nil {
		return nil
	}
	labels := []string{}
	for _, service := range catalog.Configuration.Services {
		if service.Key == n.service {
			labels = append(labels, service.Name)
			break
		}
	}
	if packageOrder {
		for _, pack := range catalog.Configuration.Packages {
			if pack.Key != n.packageKey || pack.Service != n.service {
				continue
			}
			labels = append(labels, pack.Name)
			for _, variant := range pack.Variants {
				if variant.Key == n.variantKey {
					labels = append(labels, variant.Name)
					break
				}
			}
			break
		}
	}
	return labels
}

func (n activityNames) purchase(kind string) []string {
	switch kind {
	case "shop":
		var value struct {
			Product struct {
				Title string `json:"title"`
			} `json:"product"`
			Variant struct {
				Label string `json:"label"`
			} `json:"variant"`
			Quantity         int    `json:"quantity"`
			SupplierQuantity string `json:"supplier_quantity"`
		}
		if json.Unmarshal(n.shop, &value) == nil && strings.TrimSpace(value.Product.Title) != "" {
			labels := []string{value.Product.Title, value.Variant.Label}
			if quantity, err := suppliers.Decimal(value.SupplierQuantity).Rational(); err == nil && quantity.Sign() > 0 {
				labels = append(labels, "Quantity "+value.SupplierQuantity)
			} else if value.Quantity > 1 {
				labels = append(labels, "Quantity "+strconv.Itoa(value.Quantity))
			}
			return labels
		}
	case "account":
		var value struct {
			Product struct {
				Title string `json:"title"`
			} `json:"product"`
		}
		if json.Unmarshal(n.account, &value) == nil && strings.TrimSpace(value.Product.Title) != "" {
			return []string{value.Product.Title}
		}
	default:
		if labels := n.boost(kind == "package"); strings.TrimSpace(strings.Join(labels, "")) != "" {
			return labels
		}
	}
	return []string{map[string]string{"shop": "Shop purchase", "account": "Game account", "custom": "Custom boost", "package": "Boost package"}[kind]}
}

func activityTitle(game, reference, id string, labels ...string) string {
	parts := []string{}
	seen := map[string]bool{}
	for _, label := range append([]string{game}, labels...) {
		label = strings.Join(strings.Fields(label), " ")
		if label != "" && !seen[label] {
			parts, seen[label] = append(parts, label), true
		}
	}
	if len(id) > 8 {
		id = id[:8]
	}
	return strings.Join(append(parts, reference+" "+id), " · ")
}
