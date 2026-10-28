package schema

import (
	"time"

	"entgo.io/ent"
	"entgo.io/ent/schema/field"
	"entgo.io/ent/schema/index"
)

// ShopAutomationProduct permanently binds an exact benefit identity to its listing.
type ShopAutomationProduct struct{ ent.Schema }

// Fields defines the immutable product identity and listing binding.
func (ShopAutomationProduct) Fields() []ent.Field {
	return []ent.Field{
		field.String("id").MaxLen(64).Immutable(),
		field.String("game_id").MaxLen(36).Immutable(),
		field.String("rule_id").MaxLen(36).Immutable(),
		field.String("shop_product_id").MaxLen(36).Immutable(),
		field.Time("created_at").Default(time.Now).Immutable(),
	}
}

// Indexes prevents duplicate listing bindings and supports per-game reads.
func (ShopAutomationProduct) Indexes() []ent.Index {
	return []ent.Index{index.Fields("shop_product_id").Unique().StorageKey("shop_automation_product_listing"), index.Fields("game_id", "id").StorageKey("shop_automation_product_game")}
}
