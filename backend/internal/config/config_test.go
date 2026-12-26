package config_test

import (
	"crypto/rand"
	"encoding/hex"
	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/config"
)

func TestConfiguration(t *testing.T) {
	for _, scenario := range []struct {
		environment, address, dsn string
		valid                     bool
	}{{"test", "", "root@tcp(localhost:4000)/test", true}, {"production", "127.0.0.1:8080", "app@tcp(db:4000)/app?tls=true", true}, {"", "", "", false}, {"test", "invalid", "secret", false}, {"production", "localhost:8080", "", false}} {
		key := make([]byte, 32)
		if _, err := rand.Read(key); err != nil {
			t.Fatal(err)
		}
		proxy := make([]byte, 32)
		if _, err := rand.Read(proxy); err != nil {
			t.Fatal(err)
		}
		values := map[string]string{"AUTH_KEY": hex.EncodeToString(key), "PROXY_SHARED_KEY": hex.EncodeToString(proxy), "PUBLIC_ORIGIN": "https://boosterplus.example.test", "TERMS_VERSION": "test-v1", "SMTP_HOST": "smtp.example.test", "SMTP_PORT": "587", "SMTP_FROM": "no-reply@example.test", "SMTP_TLS": "required", "APP_ENV": scenario.environment, "HTTP_ADDR": scenario.address, "DATABASE_DSN": scenario.dsn}
		values["MEDIA_S3_ENDPOINT"] = "https://objects.example.test"
		values["MEDIA_S3_REGION"] = "us-east-1"
		values["MEDIA_S3_BUCKET"] = "private-test"
		values["MEDIA_S3_ACCESS_KEY"] = "test-access"
		values["MEDIA_S3_SECRET_KEY"] = hex.EncodeToString(key)
		values["MEDIA_SCANNER_NETWORK"] = "unix"
		values["MEDIA_SCANNER_ADDRESS"] = "/run/clamav/clamd.sock"
		vaultKey := make([]byte, 32)
		if _, err := rand.Read(vaultKey); err != nil {
			t.Fatal(err)
		}
		values["VAULT_ACTIVE_KEY"] = "v1"
		values["VAULT_KEYS"] = "v1:" + hex.EncodeToString(vaultKey)
		cfg, err := config.Load(func(key string) string { return values[key] })
		if (err == nil) != scenario.valid {
			t.Errorf("unexpected validation %v", err)
		}
		if err != nil && strings.Contains(err.Error(), "secret") {
			t.Fatal("configuration leaked a secret")
		}
		if err == nil && cfg.HTTPAddress == "" {
			t.Fatal("missing default listener")
		}
		if err != nil {
			continue
		}
		// -1 marks a rejected value; 0 (unset) leaves each process its default.
		for raw, want := range map[string]int{"": 0, "30": 30, "0": -1, "201": -1, "many": -1} {
			values["DATABASE_MAX_OPEN_CONNS"] = raw
			sized, sizeErr := config.Load(func(key string) string { return values[key] })
			if (sizeErr == nil) != (want >= 0) || sized.DatabaseMaxConns != max(want, 0) {
				t.Errorf("pool size %q: got %d, %v", raw, sized.DatabaseMaxConns, sizeErr)
			}
		}
		values["DATABASE_MAX_OPEN_CONNS"] = ""
		if cfg.Telegram != nil {
			t.Error("no Telegram settings must mean no bot")
		}
		token := "100000001:" + strings.Repeat("Synthetic-", 4)
		for chat, ok := range map[string]bool{"700000001": true, "": false, "-100": false, "-100 700000001": true} {
			values["TELEGRAM_BOT_TOKEN"] = token
			values["TELEGRAM_CHAT_ID"], values["TELEGRAM_OWNER_ID"], _ = strings.Cut(chat, " ")
			bot, botErr := config.Load(func(key string) string { return values[key] })
			if (botErr == nil) != ok || ok && bot.Telegram == nil || botErr != nil && strings.Contains(botErr.Error(), token) {
				t.Errorf("chat %q: %v", chat, botErr != nil)
			}
		}
	}
}
