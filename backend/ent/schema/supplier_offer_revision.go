package schema

import (
	"time"

	"entgo.io/ent"
	"entgo.io/ent/schema/field"
	"entgo.io/ent/schema/index"
	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// SupplierOfferRevision is append-only, reviewed matching and input evidence.
type SupplierOfferRevision struct{ ent.Schema }

// Fields keep supplier metadata private and preserve every accepted revision.
func (SupplierOfferRevision) Fields() []ent.Field {
	return []ent.Field{
		field.String("id").MaxLen(36).DefaultFunc(uuid.NewString).Immutable(),
		field.String("link_id").MaxLen(36).Immutable(),
		field.Int("version").Positive().Immutable(),
		field.String("identity_digest").MaxLen(64).Immutable(),
		field.JSON("data", &suppliers.OfferMapping{}).Immutable().Sensitive(),
		field.String("created_by").MaxLen(36).Immutable(),
		field.Time("created_at").Default(time.Now).Immutable(),
	}
}

// Indexes enforce one immutable revision for each authored version.
func (SupplierOfferRevision) Indexes() []ent.Index {
	return []ent.Index{index.Fields("link_id", "version").Unique().StorageKey("supplier_offer_revision_version")}
}
