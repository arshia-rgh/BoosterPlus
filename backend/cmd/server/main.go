// Command server runs the Booster Plus HTTP API.
package main

import (
	"context"
	"log/slog"
	"os"
	"os/signal"
	"runtime/debug"
	"syscall"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/app"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/config"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/database"
)

func main() { os.Exit(run()) }

func run() int {
	// Video chunk uploads and streams hold bounded 4 MiB buffers; a soft limit
	// keeps the Go heap inside the container allowance unless GOMEMLIMIT is set.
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
	cfg, err := config.Load(os.Getenv)
	if err != nil {
		logger.ErrorContext(ctx, "configuration rejected", "error", err)
		return 1
	}
	if err := app.Server(ctx, cfg, logger); err != nil {
		logger.ErrorContext(ctx, "API stopped", "error", err)
		return 1
	}
	return 0
}
