package schema

import (
	"time"

	"entgo.io/ent"
	"entgo.io/ent/schema/field"
	"entgo.io/ent/schema/index"
	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// SupplierRoutingQuote keeps shared quotes separate from legacy pinned quotes.
type SupplierRoutingQuote struct{ ent.Schema }

// Fields are immutable commercial evidence, not a payment confirmation.
func (SupplierRoutingQuote) Fields() []ent.Field {
	return []ent.Field{
		field.String("id").MaxLen(36).DefaultFunc(uuid.NewString).Immutable(),
		field.String("user_id").MaxLen(36).Immutable(),
		field.String("shop_product_id").MaxLen(36).Immutable(),
		field.String("release_id").MaxLen(36).Immutable(),
		field.JSON("data", &suppliers.RoutingSnapshot{}).Immutable().Sensitive(),
		field.JSON("discount", map[string]any{}).Optional().Immutable(),
		field.String("order_id").MaxLen(36).Optional().Nillable(),
		field.Time("expires_at").Immutable(),
		field.Time("created_at").Default(time.Now).Immutable(),
	}
}

// Indexes bound live customer quotes and prevent reuse for multiple orders.
func (SupplierRoutingQuote) Indexes() []ent.Index {
	return []ent.Index{
		index.Fields("order_id").Unique().StorageKey("supplier_routing_quote_order"),
		index.Fields("user_id", "expires_at").StorageKey("supplier_routing_quote_customer"),
	}
}
