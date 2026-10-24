package schema

import (
	"time"

	"entgo.io/ent"
	"entgo.io/ent/schema/field"
	"entgo.io/ent/schema/index"
	"github.com/google/uuid"
)

// Discount is a versioned staff price reduction; SQL owns its schema.
type Discount struct{ ent.Schema }

// Fields maps the explicit discount columns. The definition is canonical JSON.
func (Discount) Fields() []ent.Field {
	return []ent.Field{
		field.String("id").MaxLen(36).DefaultFunc(uuid.NewString).Immutable(),
		field.Int("version").Positive().Default(1),
		field.String("status").MaxLen(16),
		field.String("scope").MaxLen(16),
		field.Int("percent").Positive(),
		field.Time("starts_at"),
		field.Time("ends_at").Optional().Nillable(),
		field.JSON("definition", map[string]any{}),
		field.String("request_key").MaxLen(36).Immutable(),
		field.String("request_hash").MaxLen(64).Immutable(),
		field.String("created_by").MaxLen(36).Immutable(),
		field.String("updated_by").MaxLen(36),
		field.Time("created_at").Default(time.Now).Immutable(),
		field.Time("updated_at").Default(time.Now),
	}
}

// Indexes mirrors the explicit SQL constraints.
func (Discount) Indexes() []ent.Index {
	return []ent.Index{
		index.Fields("created_by", "request_key").Unique().StorageKey("discount_request"),
		index.Fields("status", "starts_at", "ends_at", "id").StorageKey("discount_live"),
		index.Fields("status", "updated_at", "id").StorageKey("discount_admin"),
	}
}
