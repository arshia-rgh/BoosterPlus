package schema

import (
	"time"

	"entgo.io/ent"
	"entgo.io/ent/schema/field"
	"entgo.io/ent/schema/index"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
)

// SupplierNativeAttempt permanently binds a FazerCards POST to its encrypted
// request, independently of the provider's seven-day idempotency retention.
type SupplierNativeAttempt struct{ ent.Schema }

// Fields contains no recipient or credential plaintext.
func (SupplierNativeAttempt) Fields() []ent.Field {
	return []ent.Field{
		field.String("id").MaxLen(36).Immutable(),
		field.String("purchase_id").MaxLen(36).Immutable(),
		field.String("merchant_id").MaxLen(64).Immutable(),
		field.String("request_secret_id").MaxLen(36).Immutable(),
		field.String("request_digest").MaxLen(64).Immutable(),
		field.String("provider_id").MaxLen(80).Optional().Nillable(),
		field.String("public_id").MaxLen(80).Optional().Nillable(),
		field.JSON("scan", &fazercards.OrderScanCursor{}).Optional().Sensitive(),
		field.Bool("replay_allowed").Default(false),
		field.Int("replay_count").Default(0).NonNegative(),
		field.Time("last_replay_at").Optional().Nillable(),
		field.Time("created_at").Default(time.Now).Immutable(),
		field.Time("updated_at").Default(time.Now),
	}
}

// Indexes allocate each chargeable native order to one permanent obligation.
func (SupplierNativeAttempt) Indexes() []ent.Index {
	return []ent.Index{
		index.Fields("purchase_id").Unique().StorageKey("supplier_native_purchase"),
		index.Fields("merchant_id", "provider_id").Unique().StorageKey("supplier_native_provider"),
		index.Fields("merchant_id", "public_id").Unique().StorageKey("supplier_native_public"),
	}
}
