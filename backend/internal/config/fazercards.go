package config

import (
	"errors"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
)

// FazerCatalog enables only the fixed-host private catalog reader. The trial is
// live production access. Buying remains unavailable until separately qualified.
func FazerCatalog(getenv func(string) string, environment string) (*fazercards.Config, error) {
	enabled := getenv("FAZERCARDS_CATALOG_ENABLED")
	buying := getenv("FAZERCARDS_PURCHASES_ENABLED")
	if (enabled != "" && enabled != "false" && enabled != "true") || (buying != "" && buying != "false") {
		return nil, errors.New("FazerCards catalog requires an explicit boolean; purchasing is not enabled by catalog configuration")
	}
	if enabled != "true" {
		return nil, nil
	}
	if environment != "production" {
		return nil, errors.New("FazerCards catalog uses live production credentials only")
	}
	value := &fazercards.Config{APIKey: getenv("FAZERCARDS_API_KEY"), ExpectedAccountPin: getenv("FAZERCARDS_ACCOUNT_PIN"), WebhookSecret: getenv("FAZERCARDS_WEBHOOK_SECRET")}
	if value.ExpectedAccountPin == "" {
		return nil, errors.New("FazerCards catalog requires a reviewed account continuity pin")
	}
	if _, err := fazercards.New(*value); err != nil {
		return nil, errors.New("FazerCards credentials, account pin or webhook secret are invalid")
	}
	return value, nil
}
