package config

import (
	"errors"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
)

// FazerCatalog configures the fixed-host reader and an independent default-off
// purchase capability. A saved owner control is still required before spending.
func FazerCatalog(getenv func(string) string, environment string) (*fazercards.Config, error) {
	enabled := getenv("FAZERCARDS_CATALOG_ENABLED")
	buying := getenv("FAZERCARDS_PURCHASES_ENABLED")
	if (enabled != "" && enabled != "false" && enabled != "true") || (buying != "" && buying != "false" && buying != "true") {
		return nil, errors.New("FazerCards catalog and purchases require explicit booleans")
	}
	if enabled != "true" {
		if buying == "true" {
			return nil, errors.New("FazerCards purchases require its catalog connection")
		}
		return nil, nil
	}
	if environment != "production" {
		return nil, errors.New("FazerCards catalog uses live production credentials only")
	}
	value := &fazercards.Config{LivePurchases: buying == "true", APIKey: getenv("FAZERCARDS_API_KEY"), ExpectedAccountPin: getenv("FAZERCARDS_ACCOUNT_PIN"), WebhookSecret: getenv("FAZERCARDS_WEBHOOK_SECRET")}
	if value.ExpectedAccountPin == "" {
		return nil, errors.New("FazerCards catalog requires a reviewed account continuity pin")
	}
	if _, err := fazercards.New(*value); err != nil {
		return nil, errors.New("FazerCards credentials, account pin or webhook secret are invalid")
	}
	return value, nil
}
