package schema

import (
	"entgo.io/ent"
	"entgo.io/ent/schema/field"
)

// SupplierReadSlot paces all reconciliation readers for one pinned merchant.
// API-key rotation preserves this durable rate limit.
type SupplierReadSlot struct{ ent.Schema }

// Fields stores only a stable non-secret merchant pin and the next read time.
func (SupplierReadSlot) Fields() []ent.Field {
	return []ent.Field{
		field.String("id").MaxLen(64).Immutable(),
		field.Time("next_at"),
	}
}
