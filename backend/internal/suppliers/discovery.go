package suppliers

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
)

// DiscoveryCategory is a frozen read target, never an approved product mapping.
// Key is namespaced by family; NativeID is used only by the fixed-host adapter.
type DiscoveryCategory struct {
	Key      string `json:"key"`
	Family   string `json:"family"`
	NativeID string `json:"native_id"`
	Name     string `json:"name"`
	Icon     string `json:"icon"`
}

// CatalogDiscovery pins the category sequence of one private import. The
// upstream API does not guarantee that its catalog stays unchanged during it.
type CatalogDiscovery struct {
	Version    int                 `json:"version"`
	Connection Connection          `json:"connection"`
	Categories []DiscoveryCategory `json:"categories"`
}

// DiscoveryDigest validates bounded resumable metadata and pins its exact order.
func DiscoveryDigest(value CatalogDiscovery) (string, error) {
	if value.Version != 1 || value.Connection != FazerProduction || value.Categories == nil || len(value.Categories) > 40000 {
		return "", ErrInvalid
	}
	keys, native := map[string]bool{}, map[string]bool{}
	bytes := 128
	for _, category := range value.Categories {
		if !sourceID(category.Key) || !sourceID(category.NativeID) || (category.Family != "topup" && category.Family != "gift_card") || !plain(category.Name, 1, 500) || !plain(category.Icon, 0, 2048) || keys[category.Key] {
			return "", ErrInvalid
		}
		tuple, err := json.Marshal([]string{category.Family, category.NativeID})
		if err != nil || native[string(tuple)] {
			return "", ErrInvalid
		}
		keys[category.Key], native[string(tuple)] = true, true
		raw, err := json.Marshal(category)
		if err != nil || bytes+len(raw)+1 > 8<<20 {
			return "", ErrInvalid
		}
		bytes += len(raw) + 1
	}
	raw, err := json.Marshal(value)
	if err != nil || len(raw) > 8<<20 {
		return "", ErrInvalid
	}
	hash := sha256.Sum256(raw)
	return hex.EncodeToString(hash[:]), nil
}
