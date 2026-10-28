package schema

import (
	"time"

	"entgo.io/ent"
	"entgo.io/ent/schema/field"
)

// ShopAutomationRule records prospective authority for one game's supported catalog.
type ShopAutomationRule struct{ ent.Schema }

// Fields defines the versioned publication rule and bounded processing lease.
func (ShopAutomationRule) Fields() []ent.Field {
	return []ent.Field{
		field.String("id").MaxLen(36).Immutable(),
		field.Int("version").Default(1),
		field.Bool("enabled").Default(false),
		field.Int("markup_bps").Default(1500),
		field.JSON("templates", map[string]string{}),
		field.String("updated_by").MaxLen(36),
		field.Time("last_run_at").Optional().Nillable(),
		field.JSON("summary", map[string]int{}).Optional(),
		field.String("issue").MaxLen(64).Default(""),
		field.String("lease_owner").MaxLen(36).Default(""),
		field.Time("lease_until").Optional().Nillable(),
		field.Time("created_at").Default(time.Now).Immutable(),
		field.Time("updated_at").Default(time.Now),
	}
}
