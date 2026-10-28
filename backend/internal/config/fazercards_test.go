package config

import (
	"strings"
	"testing"
)

func TestFazerCatalogIsExplicitPinnedAndPurchaseOptIn(t *testing.T) {
	values := map[string]string{"FAZERCARDS_API_KEY": "fc_synthetic_test_key", "FAZERCARDS_ACCOUNT_PIN": strings.Repeat("a", 64)}
	get := func(key string) string { return values[key] }
	if cfg, err := FazerCatalog(get, "production"); err != nil || cfg != nil {
		t.Fatal("catalog activated implicitly", err)
	}
	values["FAZERCARDS_CATALOG_ENABLED"] = "true"
	if cfg, err := FazerCatalog(get, "production"); err != nil || cfg == nil || cfg.LivePurchases {
		t.Fatal(err)
	}
	values["FAZERCARDS_WEBHOOK_SECRET"] = "synthetic-separate-webhook-secret-1234567890"
	if cfg, err := FazerCatalog(get, "production"); err != nil || cfg == nil || cfg.WebhookSecret != values["FAZERCARDS_WEBHOOK_SECRET"] {
		t.Fatal("separate optional webhook secret was not configured", err)
	}
	values["FAZERCARDS_WEBHOOK_SECRET"] = "short"
	if _, err := FazerCatalog(get, "production"); err == nil {
		t.Fatal("malformed callback secret accepted")
	}
	values["FAZERCARDS_WEBHOOK_SECRET"] = ""
	for _, environment := range []string{"development", "test", "staging"} {
		if _, err := FazerCatalog(get, environment); err == nil {
			t.Fatal("live catalog enabled outside production")
		}
	}
	values["FAZERCARDS_PURCHASES_ENABLED"] = "true"
	if cfg, err := FazerCatalog(get, "production"); err != nil || cfg == nil || !cfg.LivePurchases {
		t.Fatal("explicit purchase capability missing", err)
	}
	values["FAZERCARDS_CATALOG_ENABLED"] = "false"
	if _, err := FazerCatalog(get, "production"); err == nil {
		t.Fatal("buying enabled without its catalog")
	}
	values["FAZERCARDS_CATALOG_ENABLED"] = "true"
	values["FAZERCARDS_PURCHASES_ENABLED"] = "yes"
	if _, err := FazerCatalog(get, "production"); err == nil {
		t.Fatal("invalid purchase flag accepted")
	}
	values["FAZERCARDS_PURCHASES_ENABLED"] = "false"
	values["FAZERCARDS_ACCOUNT_PIN"] = ""
	if _, err := FazerCatalog(get, "production"); err == nil {
		t.Fatal("account silently enrolled")
	}
}
