package schema

import (
	"time"

	"entgo.io/ent"
	"entgo.io/ent/schema/field"
	"entgo.io/ent/schema/index"
)

// SupplierAttempt retains every distinct supplier POST reference. Financial
// retries never erase or reuse a previous attempt, even after a failed order.
type SupplierAttempt struct{ ent.Schema }

// Fields maps the SQL-owned attempt ledger; error bodies live in the vault.
func (SupplierAttempt) Fields() []ent.Field {
	return []ent.Field{
		field.String("id").MaxLen(36).Immutable(),
		field.String("purchase_id").MaxLen(36).Immutable(),
		field.String("connection_id").MaxLen(32).Immutable(),
		field.Int("number").Positive().Immutable(),
		field.String("actor_id").MaxLen(36).Default("").Immutable(),
		field.String("state").MaxLen(32).Default("prepared"),
		field.String("provider_id").MaxLen(80).Optional().Nillable(),
		field.String("error_code").MaxLen(120).Default(""),
		field.Int("http_status").Default(0),
		field.String("error_secret_id").MaxLen(36).Default("").Sensitive(),
		field.String("observation_secret_id").MaxLen(36).Default("").Sensitive(),
		field.String("disposition").MaxLen(32).Default("unknown"),
		field.Time("created_at").Default(time.Now).Immutable(),
		field.Time("updated_at").Default(time.Now),
	}
}

// Indexes prevent reference/sequence/provider reuse and bound history reads.
func (SupplierAttempt) Indexes() []ent.Index {
	return []ent.Index{
		index.Fields("purchase_id", "number").Unique().StorageKey("supplier_attempt_number"),
		index.Fields("connection_id", "provider_id").Unique().StorageKey("supplier_attempt_provider"),
	}
}
