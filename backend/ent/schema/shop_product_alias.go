package schema

import (
	"time"

	"entgo.io/ent"
	"entgo.io/ent/dialect/entsql"
	"entgo.io/ent/schema"
	"entgo.io/ent/schema/field"
	"entgo.io/ent/schema/index"
)

// ShopProductAlias keeps a merged duplicate listing's old URL resolvable.
type ShopProductAlias struct{ ent.Schema }

// Annotations fixes the explicit SQL table mapping.
func (ShopProductAlias) Annotations() []schema.Annotation {
	return []schema.Annotation{entsql.Annotation{Table: "shop_product_aliases"}}
}

// Fields records the retired listing and the surviving canonical listing.
func (ShopProductAlias) Fields() []ent.Field {
	return []ent.Field{
		field.String("id").MaxLen(36).Immutable(),
		field.String("game_id").MaxLen(36).Immutable(),
		// Repointed when the survivor is itself merged later.
		field.String("canonical_product_id").MaxLen(36),
		field.String("identity_id").MaxLen(64).Immutable(),
		field.Time("created_at").Default(time.Now).Immutable(),
	}
}

// Indexes supports reverse lookups from the surviving listing.
func (ShopProductAlias) Indexes() []ent.Index {
	return []ent.Index{index.Fields("canonical_product_id", "id").StorageKey("shop_product_alias_canonical")}
}
