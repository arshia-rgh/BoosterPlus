package schema

import (
	"time"

	"entgo.io/ent"
	"entgo.io/ent/schema/field"
	"entgo.io/ent/schema/index"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// SupplierRoutingBinding is either a private draft (ID=product) or a copied
// immutable publication (ID=release). It never reinterprets legacy publications.
type SupplierRoutingBinding struct{ ent.Schema }

// Fields mirror the explicit SQL-owned routing definition.
func (SupplierRoutingBinding) Fields() []ent.Field {
	return []ent.Field{
		field.String("id").MaxLen(36).Immutable(),
		field.String("shop_product_id").MaxLen(36).Immutable(),
		field.String("release_id").MaxLen(36).Optional().Nillable().Immutable(),
		field.JSON("data", &suppliers.RoutingDefinition{}).Sensitive(),
		field.Time("created_at").Default(time.Now).Immutable(),
	}
}

// Indexes enforce one shared definition for an exact publication.
func (SupplierRoutingBinding) Indexes() []ent.Index {
	return []ent.Index{
		index.Fields("release_id").Unique().StorageKey("supplier_routing_binding_release"),
		index.Fields("shop_product_id", "id").StorageKey("supplier_routing_binding_product"),
	}
}
