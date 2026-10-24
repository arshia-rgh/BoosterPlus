package schema

import (
	"time"

	"entgo.io/ent"
	"entgo.io/ent/schema/field"
	"entgo.io/ent/schema/index"
	"github.com/google/uuid"
)

// SellerDiscount is a seller's consented price reduction for a consignment
// listing. It applies only after staff approval; its figures never change.
type SellerDiscount struct{ ent.Schema }

// Fields maps the explicit SQL columns.
func (SellerDiscount) Fields() []ent.Field {
	return []ent.Field{
		field.String("id").MaxLen(36).DefaultFunc(uuid.NewString).Immutable(),
		field.String("listing_id").MaxLen(36).Immutable(),
		field.String("offer_id").MaxLen(36).Immutable(),
		field.Int("offer_version").Immutable(),
		field.String("release_id").MaxLen(36).Immutable(),
		field.String("seller_id").MaxLen(36).Immutable(),
		field.Int("percent").Positive().Immutable(),
		field.Time("ends_at").Optional().Nillable().Immutable(),
		field.String("state").MaxLen(16),
		field.String("pending_listing_id").MaxLen(36).Optional().Nillable(),
		field.String("live_listing_id").MaxLen(36).Optional().Nillable(),
		field.JSON("data", map[string]any{}).Immutable(),
		field.String("request_key").MaxLen(36).Immutable(),
		field.String("request_hash").MaxLen(64).Immutable(),
		field.Time("consented_at").Immutable(),
		field.String("decided_by").MaxLen(36).Default(""),
		field.Time("decided_at").Optional().Nillable(),
		field.String("decision_note").MaxRuneLen(300).Default(""),
		field.Time("removed_at").Optional().Nillable(),
		field.Int("version").Positive().Default(1),
		field.Time("created_at").Default(time.Now).Immutable(),
		field.Time("updated_at").Default(time.Now),
	}
}

// Indexes mirrors the explicit SQL constraints.
func (SellerDiscount) Indexes() []ent.Index {
	return []ent.Index{
		index.Fields("seller_id", "request_key").Unique().StorageKey("seller_discount_request"),
		index.Fields("pending_listing_id").Unique().StorageKey("seller_discount_pending"),
		index.Fields("live_listing_id").Unique().StorageKey("seller_discount_live"),
		index.Fields("state", "created_at", "id").StorageKey("seller_discount_queue"),
		index.Fields("listing_id", "state", "id").StorageKey("seller_discount_listing"),
	}
}
