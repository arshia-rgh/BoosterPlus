package cli

import (
	"context"
	"encoding/json"
	"errors"
	"time"

	"entgo.io/ent/dialect"
	entsql "entgo.io/ent/dialect/sql"
	"github.com/spf13/cobra"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/config"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/database"
)

func couponCommands(getenv func(string) string) *cobra.Command {
	root := &cobra.Command{Use: "coupons", Short: "Coupon policy reports"}
	root.AddCommand(&cobra.Command{Use: "over-limit", Args: cobra.NoArgs, Short: "List stored coupons above the staff discount limits for the owner's review (read-only)", RunE: func(cmd *cobra.Command, _ []string) (result error) {
		ctx, cancel := context.WithTimeout(cmd.Context(), 2*time.Minute)
		defer cancel()
		cfg, err := config.Load(getenv)
		if err != nil {
			return err
		}
		db, err := database.Open(ctx, cfg.DatabaseDSN, cfg.Environment)
		if err != nil {
			return err
		}
		defer func() { result = errors.Join(result, db.Close()) }()
		if err = database.Ready(ctx, db); err != nil {
			return err
		}
		report, err := catalog.CouponsAboveLimits(ctx, ent.NewClient(ent.Driver(entsql.OpenDB(dialect.MySQL, db))))
		if err != nil {
			return err
		}
		encoded, err := json.MarshalIndent(map[string]any{"coupons": report}, "", "  ")
		if err != nil {
			return err
		}
		_, err = cmd.OutOrStdout().Write(append(encoded, '\n'))
		return err
	}})
	return root
}
