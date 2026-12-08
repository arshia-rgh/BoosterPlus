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

// Card #466: staff read homepage stage views on the server; there is no
// endpoint or page for them.
func homeViewsCommand(getenv func(string) string) *cobra.Command {
	return &cobra.Command{Use: "home-views", Args: cobra.NoArgs, Short: "Print homepage stage views per game slug per UTC day (read-only; a rough signal, not clicks)", Long: "Prints every stored count, oldest day first: homepage loads with a valid ?game=<slug>, revalidations included, under a ceiling per slug per minute. The lead game's key links to plain / and is not counted, so the lead game reads low. A rough signal anyone can inflate or hold down; never use it for money, ranking or anything visitors see.", RunE: func(cmd *cobra.Command, _ []string) (result error) {
		ctx, cancel := context.WithTimeout(cmd.Context(), time.Minute)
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
		views, err := catalog.HomeViews(ctx, ent.NewClient(ent.Driver(entsql.OpenDB(dialect.MySQL, db))))
		if err != nil {
			return err
		}
		encoded, err := json.MarshalIndent(map[string]any{"home_views": views}, "", "  ")
		if err != nil {
			return err
		}
		_, err = cmd.OutOrStdout().Write(append(encoded, '\n'))
		return err
	}}
}
