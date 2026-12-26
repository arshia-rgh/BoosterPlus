// Package config validates runtime configuration without logging secrets.
package config

import (
	"errors"
	"net"
	"strconv"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/database"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/privacyjournal"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/telegram"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/vault"
)

// Config contains process configuration. Never log the whole value.
type Config struct {
	Environment string
	HTTPAddress string
	DatabaseDSN string
	// DatabaseMaxConns bounds this process's database pool; 0 (unset) keeps
	// the process default: 10 for the API, jobs.PoolSize for the worker. With
	// several API instances the database sees instances times this many.
	DatabaseMaxConns int
	Identity         identity.Config
	Media            Media
	Vault            *vault.Keyring
	Crypto           Crypto
	PrivacyJournal   *privacyjournal.Journal
	Suppliers        []suppliers.Config
	FazerCatalog     *fazercards.Config
	PriceSync        time.Duration
	Telegram         *telegram.Config
}

// Load rejects unknown environments and malformed listener addresses.
func Load(getenv func(string) string) (Config, error) {
	cfg := Config{Environment: getenv("APP_ENV"), HTTPAddress: getenv("HTTP_ADDR"), DatabaseDSN: getenv("DATABASE_DSN")}
	if cfg.Environment != "development" && cfg.Environment != "test" && cfg.Environment != "staging" && cfg.Environment != "production" {
		return Config{}, errors.New("APP_ENV must be development, test, staging, or production")
	}
	if cfg.HTTPAddress == "" {
		cfg.HTTPAddress = "127.0.0.1:8080"
	}
	_, port, addressErr := net.SplitHostPort(cfg.HTTPAddress)
	number, portErr := strconv.Atoi(port)
	if addressErr != nil || portErr != nil || number < 1 || number > 65535 {
		return Config{}, errors.New("HTTP_ADDR must be a host:port address")
	}
	if err := database.Validate(cfg.DatabaseDSN, cfg.Environment); err != nil {
		return Config{}, err
	}
	if raw := getenv("DATABASE_MAX_OPEN_CONNS"); raw != "" {
		limit, limitErr := strconv.Atoi(raw)
		if limitErr != nil || limit < 1 || limit > 200 {
			return Config{}, errors.New("DATABASE_MAX_OPEN_CONNS must be a number from 1 to 200")
		}
		cfg.DatabaseMaxConns = limit
	}
	auth, authErr := Identity(getenv, cfg.Environment)
	if authErr != nil {
		return Config{}, authErr
	}
	cfg.Identity = auth
	media, mediaErr := PrivateMedia(getenv, cfg.Environment)
	if mediaErr != nil {
		return Config{}, mediaErr
	}
	cfg.Media = media
	keys, keyErr := CredentialKeys(getenv)
	if keyErr != nil {
		return Config{}, keyErr
	}
	cfg.Vault = keys
	cryptoConfig, cryptoErr := crypto(getenv, cfg.Identity.PublicOrigin)
	if cryptoErr != nil {
		return Config{}, cryptoErr
	}
	cfg.Crypto = cryptoConfig
	journal, _, journalErr := PrivacyRecovery(getenv)
	if journalErr != nil {
		return Config{}, journalErr
	}
	cfg.PrivacyJournal = journal
	connections, supplierErr := SupplierCatalogs(getenv, cfg.Environment)
	if supplierErr != nil {
		return Config{}, supplierErr
	}
	cfg.Suppliers = connections
	fazer, fazerErr := FazerCatalog(getenv, cfg.Environment)
	if fazerErr != nil {
		return Config{}, fazerErr
	}
	cfg.FazerCatalog = fazer
	interval, intervalErr := SupplierPriceSync(getenv)
	if intervalErr != nil {
		return Config{}, intervalErr
	}
	cfg.PriceSync = interval
	bot, botErr := telegram.NewConfig(getenv("TELEGRAM_BOT_TOKEN"), getenv("TELEGRAM_CHAT_ID"), getenv("TELEGRAM_OWNER_ID"), getenv("TELEGRAM_API_URL"))
	if botErr != nil {
		return Config{}, botErr
	}
	cfg.Telegram = bot
	return cfg, nil
}
