package schema

import (
	"entgo.io/ent"
	"entgo.io/ent/schema/field"
	"entgo.io/ent/schema/index"
	"github.com/google/uuid"
)

// AvailabilityMatch is one account that fitted an account alert at its last check.
type AvailabilityMatch struct{ ent.Schema }

// Fields mirrors the hand-authored migration.
func (AvailabilityMatch) Fields() []ent.Field {
	return []ent.Field{
		field.String("id").MaxLen(36).DefaultFunc(uuid.NewString).Immutable(),
		field.String("target_id").MaxLen(36).Immutable(),
		field.String("listing_id").MaxLen(36).Immutable(),
	}
}

// Indexes mirrors SQL uniqueness.
func (AvailabilityMatch) Indexes() []ent.Index {
	return []ent.Index{
		index.Fields("target_id", "listing_id").Unique().StorageKey("availability_match"),
	}
}
