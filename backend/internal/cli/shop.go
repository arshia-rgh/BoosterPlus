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
	"github.com/arshia-rgh/BoosterPlus/backend/internal/config"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/database"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func shopCommands(getenv func(string) string) *cobra.Command {
	root := &cobra.Command{Use: "shop", Short: "Audited shop catalog operations"}
	var connection, gameSlug, operator string
	var execute bool
	var ids []string
	retire := &cobra.Command{Use: "retire-provider", Args: cobra.NoArgs, Short: "Archive a game's published listings that sell only one provider (reports only unless --execute)", RunE: func(cmd *cobra.Command, _ []string) (result error) {
		if operator == "" {
			return errors.New("--operator is required")
		}
		if execute && len(ids) == 0 {
			return errors.New("--execute requires --ids from a reviewed report")
		}
		ctx, cancel := context.WithTimeout(cmd.Context(), 10*time.Minute)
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
		client := ent.NewClient(ent.Driver(entsql.OpenDB(dialect.MySQL, db)))
		auth, err := identity.New(client, cfg.Identity, nil, nil)
		if err != nil {
			return err
		}
		report, err := shop.New(client, auth, nil).RetireProviderListings(ctx, suppliers.Connection(connection), gameSlug, operator, execute, ids)
		encoded, encodeErr := json.MarshalIndent(report, "", "  ")
		if encodeErr == nil {
			_, encodeErr = cmd.OutOrStdout().Write(append(encoded, '\n'))
		}
		return errors.Join(err, encodeErr)
	}}
	retire.Flags().StringVar(&connection, "connection", string(suppliers.NexusProduction), "provider whose single-provider listings are archived")
	retire.Flags().StringVar(&gameSlug, "game", "mobile-legends", "game slug")
	retire.Flags().StringVar(&operator, "operator", "", "audited operator reference")
	retire.Flags().BoolVar(&execute, "execute", false, "archive the listings; without it only a report is printed")
	retire.Flags().StringSliceVar(&ids, "ids", nil, "only these listing IDs (from a reviewed report)")
	root.AddCommand(retire)
	return root
}
