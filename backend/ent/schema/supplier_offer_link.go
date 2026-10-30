package schema

import (
	"time"

	"entgo.io/ent"
	"entgo.io/ent/schema/field"
	"entgo.io/ent/schema/index"
	"github.com/google/uuid"
)

// SupplierOfferLink owns an exact source tuple. Publication snapshots, rather
// than this mutable review pointer, determine an accepted order's candidates.
type SupplierOfferLink struct{ ent.Schema }

// Fields exclude credentials and recipient values.
func (SupplierOfferLink) Fields() []ent.Field {
	return []ent.Field{
		field.String("id").MaxLen(36).DefaultFunc(uuid.NewString).Immutable(),
		// A link moves only when duplicate listings merge into one canonical
		// listing; captured snapshots keep their own link revisions.
		field.String("shop_product_id").MaxLen(36),
		field.String("connection_id").MaxLen(32).Immutable(),
		field.String("merchant_id").MaxLen(64).Immutable(),
		field.String("product_id").MaxLen(240).Immutable(),
		field.String("offer_id").MaxLen(240).Immutable(),
		field.Int("version").Positive().Default(1),
		field.String("current_revision").MaxLen(36),
		field.Bool("enabled").Default(false),
		field.String("created_by").MaxLen(36).Immutable(),
		field.String("updated_by").MaxLen(36),
		field.Time("created_at").Default(time.Now).Immutable(),
		field.Time("updated_at").Default(time.Now),
	}
}

// Indexes prevent silently linking one source to multiple public products.
func (SupplierOfferLink) Indexes() []ent.Index {
	return []ent.Index{
		index.Fields("connection_id", "merchant_id", "product_id", "offer_id").Unique().StorageKey("supplier_offer_link_source"),
		index.Fields("shop_product_id", "id").StorageKey("supplier_offer_link_product"),
	}
}
