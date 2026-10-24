package schema

import (
	"time"

	"entgo.io/ent"
	"entgo.io/ent/schema/field"
	"entgo.io/ent/schema/index"
	"github.com/google/uuid"
)

// DiscountRevision is append-only history of every discount change.
type DiscountRevision struct{ ent.Schema }

// Fields maps immutable revision columns.
func (DiscountRevision) Fields() []ent.Field {
	return []ent.Field{
		field.String("id").MaxLen(36).DefaultFunc(uuid.NewString).Immutable(),
		field.String("discount_id").MaxLen(36).Immutable(),
		field.Int("version").Positive().Immutable(),
		field.String("status").MaxLen(16).Immutable(),
		field.String("action").MaxLen(24).Immutable(),
		field.JSON("definition", map[string]any{}).Immutable(),
		field.String("actor_id").MaxLen(36).Immutable(),
		field.Time("created_at").Default(time.Now).Immutable(),
	}
}

// Indexes mirrors the SQL revision constraint.
func (DiscountRevision) Indexes() []ent.Index {
	return []ent.Index{index.Fields("discount_id", "version").Unique().StorageKey("discount_revision")}
}
