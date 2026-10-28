package schema

import (
	"time"

	"entgo.io/ent"
	"entgo.io/ent/schema/field"
	"entgo.io/ent/schema/index"
	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// SupplierRoutingPlan precedes supplier selection. SelectedPurchaseID may only
// transition from NULL once, under a fenced transaction after verified payment.
// Existing SupplierPurchase identities are never changed or backfilled.
type SupplierRoutingPlan struct{ ent.Schema }

// Fields keep accepted candidates and encrypted canonical input references
// immutable. Selection evidence contains no recipient values or credentials.
func (SupplierRoutingPlan) Fields() []ent.Field {
	return []ent.Field{
		field.String("id").MaxLen(36).DefaultFunc(uuid.NewString).Immutable(),
		field.String("order_id").MaxLen(36).Immutable(),
		field.String("contract_id").MaxLen(36).Immutable(),
		field.String("user_id").MaxLen(36).Immutable(),
		field.String("quote_id").MaxLen(36).Immutable(),
		field.JSON("data", &suppliers.RoutingSnapshot{}).Immutable().Sensitive(),
		field.String("input_secret_id").MaxLen(36).Immutable(),
		field.String("state").MaxLen(32).Default("awaiting_payment"),
		field.Int("version").Positive().Default(1),
		field.String("selected_purchase_id").MaxLen(36).Optional().Nillable(),
		field.JSON("selection", &suppliers.RouteSelection{}).Optional().Sensitive(),
		field.Time("selected_at").Optional().Nillable(),
		field.String("lease_owner").MaxLen(36).Default("").Sensitive(),
		field.Time("lease_until").Optional().Nillable(),
		field.String("issue").MaxLen(64).Default(""),
		field.Time("next_check"),
		field.Time("created_at").Default(time.Now).Immutable(),
		field.Time("updated_at").Default(time.Now),
	}
}

// Indexes keep order and contract fences independent and selection one-to-one.
func (SupplierRoutingPlan) Indexes() []ent.Index {
	return []ent.Index{
		index.Fields("order_id").Unique().StorageKey("supplier_routing_plan_order"),
		index.Fields("contract_id").Unique().StorageKey("supplier_routing_plan_contract"),
		index.Fields("quote_id").Unique().StorageKey("supplier_routing_plan_quote"),
		index.Fields("selected_purchase_id").Unique().StorageKey("supplier_routing_plan_purchase"),
		index.Fields("next_check", "id").StorageKey("supplier_routing_plan_due"),
	}
}
