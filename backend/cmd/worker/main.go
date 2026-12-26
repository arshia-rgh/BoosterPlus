// Command worker runs durable background jobs; it never migrates schema.
package main

import (
	"context"
	"errors"
	"log/slog"
	"os"
	"os/signal"
	"runtime/debug"
	"syscall"

	"entgo.io/ent/dialect"
	entsql "entgo.io/ent/dialect/sql"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/availability"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/businessalerts"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/config"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/database"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fulfillment"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/media"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/news"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/notifications"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/ownernumbers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments/nowpayments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/supply"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/telegram"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/vault"
)

func main() { os.Exit(run()) }

func run() int {
	// Video processing holds a few 4 MiB buffers; a soft limit keeps the Go heap
	// inside the container allowance unless operators set GOMEMLIMIT themselves.
	if os.Getenv("GOMEMLIMIT") == "" {
		debug.SetMemoryLimit(320 << 20)
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	if err := database.LogDriverTo(logger); err != nil {
		logger.ErrorContext(ctx, "database driver logger rejected", "error", err)
		return 1
	}
	if err := work(ctx, logger); err != nil {
		logger.ErrorContext(ctx, "worker stopped", "error", err)
		return 1
	}
	return 0
}

func work(ctx context.Context, logger *slog.Logger) (result error) {
	cfg, err := config.Load(os.Getenv)
	if err != nil {
		return err
	}
	telegram.Enable(cfg.Telegram != nil, logger) // Before the loops below, whose events may queue alerts.
	db, err := database.Open(ctx, cfg.DatabaseDSN, cfg.Environment)
	if err != nil {
		return err
	}
	defer func() { result = errors.Join(result, db.Close()) }()
	pool := poolSize(cfg.DatabaseMaxConns)
	db.SetMaxOpenConns(pool)
	db.SetMaxIdleConns(max(1, pool/2))
	if pool < jobs.PoolSize {
		logger.WarnContext(ctx, "worker database pool is below what its lanes need", "pool", pool, "recommended", jobs.PoolSize)
	}
	if err = database.Ready(ctx, db); err != nil {
		return err
	}
	client := ent.NewClient(ent.Driver(entsql.OpenDB(dialect.MySQL, db)))
	auth, authErr := identity.New(client, cfg.Identity, nil, nil)
	if authErr != nil {
		return authErr
	}
	sender, senderErr := identity.NewSMTP(cfg.Identity)
	if senderErr != nil {
		return senderErr
	}
	files := media.New(client, auth, media.NewS3(cfg.Media.Endpoint, cfg.Media.Region, cfg.Media.Bucket, cfg.Media.Access, cfg.Media.Secret, "media/"), media.Clamd{Network: cfg.Media.ScannerNetwork, Address: cfg.Media.ScannerAddress})
	secrets, secretErr := vault.New(client, auth, cfg.Vault, vault.DenyAll, nil)
	if secretErr != nil {
		return secretErr
	}
	execution, executionErr := fulfillment.New(client, auth, cfg.Vault, nil)
	if executionErr != nil {
		return executionErr
	}
	alerts, alertErr := availability.New(client, auth, cfg.Identity.PublicOrigin, nil)
	if alertErr != nil {
		return alertErr
	}
	maintenance, stopMaintenance := context.WithCancel(ctx)
	defer stopMaintenance()
	alertsDone := make(chan struct{})
	go func() { defer close(alertsDone); alerts.RunReconciliation(maintenance, logger) }()
	defer func() { stopMaintenance(); <-alertsDone }()
	remindersDone := make(chan struct{})
	go func() { defer close(remindersDone); execution.RunReminders(maintenance, logger) }()
	defer func() { stopMaintenance(); <-remindersDone }()
	vaultDone := make(chan struct{})
	go func() { defer close(vaultDone); secrets.RunCleanup(maintenance, logger) }()
	defer func() { stopMaintenance(); <-vaultDone }()
	mediaDone := make(chan struct{})
	go func() { defer close(mediaDone); files.RunCleanup(maintenance, logger) }()
	defer func() { stopMaintenance(); <-mediaDone }()
	done := make(chan struct{})
	go func() { defer close(done); auth.RunCleanup(maintenance, logger) }()
	defer func() { stopMaintenance(); <-done }()
	logger.InfoContext(ctx, "worker started")
	handlers := map[string]jobs.Handler{"system.ping": func(ctx context.Context, job jobs.Job) error {
		logger.InfoContext(ctx, "system job completed", "job_id", job.ID)
		return nil
	}}
	var provider payments.Provider
	if cfg.Crypto.Provider != nil {
		provider, err = nowpayments.New(*cfg.Crypto.Provider)
		if err != nil {
			return err
		}
	}
	finance := payments.New(client, auth, provider, cfg.Crypto.Account, cfg.Crypto.Enabled, nil)
	if outgoing, ok := provider.(payments.OutgoingProvider); ok {
		finance.ConfigureOutgoing(outgoing, cfg.Crypto.OutgoingEnabled)
	}
	financeDone := make(chan struct{})
	go func() { defer close(financeDone); finance.RunMaintenance(maintenance, logger) }()
	defer func() { stopMaintenance(); <-financeDone }()
	handlers["news.publish"] = news.New(client, auth, nil).PublishHandler()
	supplierStore, supplierErr := supply.FromConfig(client, auth, cfg.Suppliers, cfg.FazerCatalog)
	if supplierErr != nil {
		return supplierErr
	}
	handlers["supplier.import"] = supplierStore.ImportHandler()
	supplierPurchaser, supplierErr := supply.PurchaserFromConfig(client, cfg.Vault, cfg.Suppliers, cfg.FazerCatalog)
	if supplierErr != nil {
		return supplierErr
	}
	handlers["supplier.dispatch"] = supplierPurchaser.Handler()
	handlers["supplier.route"] = supplierPurchaser.RoutingHandler()
	handlers["supplier.reconcile"] = supplierPurchaser.ReconcileHandler()
	// Automatic supplier price checks read catalog prices only; purchasing stays
	// governed by the separate process switch and connection controls.
	pricing := shop.New(client, auth, nil).WithSupplier(supplierPurchaser).WithPriceSync(cfg.PriceSync).WithAutomaticCatalogs(supplierStore)
	handlers["shop.automation"] = pricing.ShopAutomationHandler()
	handlers["shop.nexus_maintenance"] = pricing.NexusMaintenanceHandler()
	handlers["supplier.price_sync"] = pricing.PriceSyncHandler()
	handlers["supplier.routing_price_sync"] = pricing.RoutingPriceSyncHandler()
	pricingDone := make(chan struct{})
	go func() { defer close(pricingDone); pricing.RunPriceSchedule(maintenance, logger) }()
	defer func() { stopMaintenance(); <-pricingDone }()
	// Discount browse keys only order and filter listings; prices are computed on read.
	discountDone := make(chan struct{})
	go func() { defer close(discountDone); discounts.RunReprojection(maintenance, client, logger) }()
	defer func() { stopMaintenance(); <-discountDone }()
	supplierDone := make(chan struct{})
	go func() { defer close(supplierDone); supplierPurchaser.RunMaintenance(maintenance, logger) }()
	defer func() { stopMaintenance(); <-supplierDone }()
	handlers["payments.refund"] = finance.HoldLegacyTransferHandler()
	handlers["payments.payout"] = finance.HoldLegacyTransferHandler()
	handlers["payments.seller_obligation"] = finance.SellerObligationHandler()
	handlers["payments.outgoing_reconcile"] = finance.OutgoingHandler()
	handlers["payments.invoice"] = finance.InvoiceHandler()
	handlers["payments.wallet_invoice"] = finance.WalletInvoiceHandler()
	handlers["payments.reconcile"] = finance.ReconcileHandler()
	handlers["identity.email"] = auth.EmailHandler(sender)
	notices, noticeErr := notifications.New(client, auth, cfg.Identity.PublicOrigin)
	if noticeErr != nil {
		return noticeErr
	}
	handlers["activity.email"] = notices.EmailHandler(sender)
	handlers["media.scan"] = files.ScanHandler()
	// Lanes run jobs side by side; one video step at a time keeps the worker's
	// memory where the single loop had it, under the soft limit above.
	handlers["media.video"] = jobs.Serial(files.VideoHandler())
	handlers["availability.changed"] = alerts.ChangedHandler()
	handlers["availability.fanout"] = alerts.FanoutHandler()
	handlers["availability.email"] = alerts.EmailHandler(sender)
	bot := telegram.New(cfg.Telegram, db, func(path string) (string, error) { return auth.PortalLink(identity.PortalAdmin, path) }, logger)
	businessalerts.Register(bot, client, execution, finance, logger, nil)
	ownernumbers.Register(bot, db, client, finance, nil)
	bot.Switches() // After every other command, so that /help lists it behind them.
	botDone := make(chan struct{})
	go func() { defer close(botDone); bot.Run(maintenance) }()
	defer func() { stopMaintenance(); <-botDone }()
	return jobs.Run(ctx, jobs.New(db), handlers, logger)
}

// poolSize honours DATABASE_MAX_OPEN_CONNS; unset, it fits every job lane,
// its heartbeat and the maintenance loops.
func poolSize(configured int) int {
	if configured > 0 {
		return configured
	}
	return jobs.PoolSize
}
