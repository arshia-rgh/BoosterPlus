package fazercards

import (
	"context"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// Connection is fixed, with no production/test token crossover.
func (c *Client) Connection() suppliers.Connection { return suppliers.FazerProduction }

// MerchantID is the explicitly enrolled private continuity pin, not the API key.
func (c *Client) MerchantID() string { return c.accountPin }

// Catalog refuses accidental unbounded bulk fetching. The import coordinator
// must use Discover and CatalogPage, persisting progress between categories.
func (c *Client) Catalog(context.Context) (suppliers.Catalog, error) {
	return suppliers.Catalog{}, ErrInvalid
}

// Discover freezes both catalog families without merging them by display name.
func (c *Client) Discover(ctx context.Context) (suppliers.CatalogDiscovery, error) {
	value := suppliers.CatalogDiscovery{Version: 1, Connection: c.Connection(), Categories: []suppliers.DiscoveryCategory{}}
	for _, kind := range []Kind{TopUp, GiftCard} {
		items, err := c.Categories(ctx, kind)
		if err != nil {
			return suppliers.CatalogDiscovery{}, err
		}
		for _, category := range items {
			icon := ""
			if category.ImageURL != nil {
				icon = *category.ImageURL
			}
			value.Categories = append(value.Categories, suppliers.DiscoveryCategory{Key: sourceKey(string(kind), category.ID), Family: string(kind), NativeID: category.ID, Name: category.Name, Icon: icon})
		}
	}
	if _, err := suppliers.DiscoveryDigest(value); err != nil {
		return suppliers.CatalogDiscovery{}, ErrEvidence
	}
	return value, nil
}

// CatalogPage reads exactly one frozen category. Every read rechecks account
// continuity; unsupported evidence stays private and cannot authorize buying.
func (c *Client) CatalogPage(ctx context.Context, category suppliers.DiscoveryCategory) ([]suppliers.Product, error) {
	if category.Key != sourceKey(category.Family, category.NativeID) {
		return nil, ErrEvidence
	}
	switch Kind(category.Family) {
	case TopUp:
		value, err := c.TopUpOffers(ctx, category.NativeID)
		if err != nil {
			return nil, err
		}
		return NormalizeTopUps(value)
	case GiftCard:
		value, err := c.GiftCards(ctx, category.NativeID)
		if err != nil {
			return nil, err
		}
		return NormalizeGiftCards(value)
	default:
		return nil, ErrInvalid
	}
}

// RetryDelay exposes only bounded transport timing to the durable import queue.
func (e *ReadError) RetryDelay() time.Duration { return e.RetryAfter }

// RetryableRead schedules only read operations, never a purchase resubmission.
func (e *ReadError) RetryableRead() bool { return e.Status == 429 || e.Status >= 500 }
