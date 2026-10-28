package supply

import (
	"context"
	"log/slog"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/vault"
)

// PurchaserFromConfig binds fixed-host adapters to the same vault as the API.
// Test and live purchasing require their separate, environment-bound opt-ins.
func PurchaserFromConfig(client *ent.Client, keys *vault.Keyring, configs []suppliers.Config, fazer ...*fazercards.Config) (*Purchaser, error) {
	if len(fazer) > 1 {
		return nil, ErrInvalid
	}
	providers := make([]PurchaseProvider, 0, len(configs))
	enabled := false
	for i, config := range configs {
		if i > 0 && enabled != (config.TestOrdersEnabled || config.LiveOrdersEnabled) {
			return nil, ErrInvalid
		}
		enabled = config.TestOrdersEnabled || config.LiveOrdersEnabled
		provider, err := suppliers.New(config)
		if err != nil {
			return nil, err
		}
		providers = append(providers, provider)
	}
	result, err := NewPurchaser(client, keys, providers, enabled, nil)
	if err != nil {
		return nil, err
	}
	if len(fazer) == 1 && fazer[0] != nil {
		reader, e := fazercards.NewPurchaseClient(*fazer[0])
		if e != nil {
			return nil, e
		}
		// Native reconciliation is installed even while creation is paused.
		// Product-level guards exclude unqualified code delivery even after the
		// explicit process opt-in and the separate saved owner control.
		if e = result.AddNativeFazer(reader, fazer[0].LivePurchases); e != nil {
			return nil, e
		}
	}
	return result, nil
}

// RunMaintenance reconciles with GETs and wakes eligible unclaimed paid jobs.
// It never issues a create POST itself. Pausing new purchases
// must not suppress delivery updates for an already accepted supplier order.
func (s *Purchaser) RunMaintenance(ctx context.Context, logger *slog.Logger) {
	ticker := time.NewTicker(time.Minute)
	defer ticker.Stop()
	for {
		if len(s.providers) > 0 || s.fazer != nil {
			if err := s.Maintain(ctx); err != nil && ctx.Err() == nil {
				logger.ErrorContext(ctx, "supplier delivery reconciliation requires attention")
			}
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}
