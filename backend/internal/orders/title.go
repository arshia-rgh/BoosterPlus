package orders

import (
	"strings"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
)

// orderTitle names what the customer bought, read only from the order's own
// immutable snapshots: the catalog release captured at submission for boosts
// and packages, the shop purchase snapshot, or the reviewed account listing.
// It never reads a current catalog or listing, recipient answers or credentials.
// An order whose snapshot has no usable name gets no title, never a made-up one.
func orderTitle(row *ent.Order) string {
	switch row.Kind {
	case order.KindShop:
		if joinTitle(path(row.ShopSnapshot, "product", "title")) == "" {
			return "" // A variant label alone ("Global") does not name a product.
		}
		return joinTitle(path(row.ShopSnapshot, "product", "title"), path(row.ShopSnapshot, "variant", "label"))
	case order.KindAccount:
		return joinTitle(path(row.AccountSnapshot, "product", "title"))
	case order.KindPackage:
		if pack := findByKey(path(row.Snapshot, "configuration", "packages"), row.PackageKey, row.Service); pack != nil {
			if name := joinTitle(pack["name"]); name != "" {
				return joinTitle(pack["name"], path(findByKey(pack["variants"], row.VariantKey, ""), "name"))
			}
		}
		return serviceTitle(row)
	case order.KindCustom:
		return serviceTitle(row)
	}
	return ""
}

// Title is orderTitle for other packages' read projections, such as the
// booster assignment and earnings views.
func Title(row *ent.Order) string { return orderTitle(row) }

// PublicPurchase names only the sort of purchase behind published feedback: the
// boost service or the shop category. An account sale has no name of its own,
// because its listing title could identify the account that was sold.
func PublicPurchase(row *ent.Order) (kind, name string) {
	switch row.Kind {
	case order.KindAccount:
		return "account", ""
	case order.KindShop:
		return "shop", joinTitle(path(row.ShopSnapshot, "product", "category"))
	case order.KindPackage, order.KindCustom:
	}
	return "boost", serviceTitle(row)
}

func serviceTitle(row *ent.Order) string {
	return joinTitle(path(findByKey(path(row.Snapshot, "configuration", "services"), row.Service, ""), "name"))
}

// path walks decoded JSON objects; any other shape yields nil.
func path(value any, keys ...string) any {
	for _, key := range keys {
		object, ok := value.(map[string]any)
		if !ok {
			return nil
		}
		value = object[key]
	}
	return value
}

// findByKey returns the first object in a decoded JSON array with the given
// key and, when service is not empty, the given parent service.
func findByKey(list any, key, service string) map[string]any {
	items, ok := list.([]any)
	if !ok || key == "" {
		return nil
	}
	for _, item := range items {
		object, ok := item.(map[string]any)
		if !ok || object["key"] != key {
			continue
		}
		if service == "" || object["service"] == service {
			return object
		}
	}
	return nil
}

// joinTitle keeps distinct non-empty string parts with normalized whitespace.
func joinTitle(parts ...any) string {
	labels := make([]string, 0, len(parts))
	for _, part := range parts {
		text, ok := part.(string)
		if !ok {
			continue
		}
		text = strings.Join(strings.Fields(text), " ")
		if text != "" && (len(labels) == 0 || !strings.EqualFold(labels[len(labels)-1], text)) {
			labels = append(labels, text)
		}
	}
	title := strings.Join(labels, " · ")
	if runes := []rune(title); len(runes) > 200 {
		title = string(runes[:200])
	}
	return title
}
