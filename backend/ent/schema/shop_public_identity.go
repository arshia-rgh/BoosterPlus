package schema

import (
	"time"

	"entgo.io/ent"
	"entgo.io/ent/schema/field"
	"entgo.io/ent/schema/index"
)

// ShopPublicIdentity is the durable claim that one listing sells one public
// product identity (game, benefit, units, region and delivery method).
type ShopPublicIdentity struct{ ent.Schema }

// Fields keys the claim by the public identity digest.
func (ShopPublicIdentity) Fields() []ent.Field {
	return []ent.Field{
		field.String("id").MaxLen(64).Immutable(),
		field.String("game_id").MaxLen(36).Immutable(),
		field.String("shop_product_id").MaxLen(36),
		field.Time("created_at").Default(time.Now).Immutable(),
		field.Time("updated_at").Default(time.Now),
	}
}

// Indexes keeps each listing to one public identity claim.
func (ShopPublicIdentity) Indexes() []ent.Index {
	return []ent.Index{index.Fields("shop_product_id").Unique().StorageKey("shop_public_identity_listing"), index.Fields("game_id", "id").StorageKey("shop_public_identity_game")}
}
