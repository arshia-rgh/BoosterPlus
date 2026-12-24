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
	retire := &cobra.Command{Use: "retire-provider", Args: cobra.NoArgs, Short: "Archive a game's published listings that sell only one provider (reports only unless --execute)", RunE: func(cmd *cobra.Command, _ []string) error {
		if err := reviewedRun(operator, execute, ids); err != nil {
			return err
		}
		return withShop(cmd, getenv, func(ctx context.Context, store *shop.Store) (any, error) {
			return store.RetireProviderListings(ctx, suppliers.Connection(connection), gameSlug, operator, execute, ids)
		})
	}}
	retire.Flags().StringVar(&connection, "connection", string(suppliers.NexusProduction), "provider whose single-provider listings are archived")
	retire.Flags().StringVar(&gameSlug, "game", "mobile-legends", "game slug")
	retire.Flags().StringVar(&operator, "operator", "", "audited operator reference")
	retire.Flags().BoolVar(&execute, "execute", false, "archive the listings; without it only a report is printed")
	retire.Flags().StringSliceVar(&ids, "ids", nil, "only these listing IDs (from a reviewed report)")
	terms := &cobra.Command{Use: "update-terms", Args: cobra.NoArgs, Short: "Publish the approved refund, fee and review terms on a game's products (reports only unless --execute)", RunE: func(cmd *cobra.Command, _ []string) error {
		if err := reviewedRun(operator, execute, ids); err != nil {
			return err
		}
		return withShop(cmd, getenv, func(ctx context.Context, store *shop.Store) (any, error) {
			return store.UpdateTerms(ctx, gameSlug, operator, execute, ids)
		})
	}}
	terms.Flags().StringVar(&gameSlug, "game", "mobile-legends", "game slug")
	terms.Flags().StringVar(&operator, "operator", "", "audited operator reference")
	terms.Flags().BoolVar(&execute, "execute", false, "change the products; without it only a report is printed")
	terms.Flags().StringSliceVar(&ids, "ids", nil, "only these product IDs (from a reviewed report)")
	root.AddCommand(retire, terms)
	return root
}

func reviewedRun(operator string, execute bool, ids []string) error {
	if operator == "" {
		return errors.New("--operator is required")
	}
	if execute && len(ids) == 0 {
		return errors.New("--execute requires --ids from a reviewed report")
	}
	return nil
}

// withShop runs one bounded shop operation and prints its report, also when
// the operation stopped with an error part way.
func withShop(cmd *cobra.Command, getenv func(string) string, run func(context.Context, *shop.Store) (any, error)) (result error) {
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
	report, err := run(ctx, shop.New(client, auth, nil))
	encoded, encodeErr := json.MarshalIndent(report, "", "  ")
	if encodeErr == nil {
		_, encodeErr = cmd.OutOrStdout().Write(append(encoded, '\n'))
	}
	return errors.Join(err, encodeErr)
}
