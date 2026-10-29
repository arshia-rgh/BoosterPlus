package schema

import (
	"time"

	"entgo.io/ent"
	"entgo.io/ent/schema/field"
	"entgo.io/ent/schema/index"
	"github.com/google/uuid"
)

// MediaVideo records one chunked video; object keys are server-derived and
// image code paths never resolve these rows.
type MediaVideo struct{ ent.Schema }

// Fields mirrors the hand-authored SQL migration.
func (MediaVideo) Fields() []ent.Field {
	return []ent.Field{
		field.String("id").MaxLen(36).DefaultFunc(uuid.NewString).Immutable(),
		field.String("user_id").MaxLen(36).Immutable(),
		field.Enum("purpose").Values("seller", "listing", "news").Immutable(),
		field.String("submission_id").MaxLen(36).Optional().Nillable().Immutable(),
		field.String("current_slot").MaxLen(16).Optional().Nillable(),
		field.String("request_key").MaxLen(36).Immutable(),
		field.String("request_hash").MaxLen(64).Immutable(),
		field.String("declared_type").MaxLen(32).Immutable(),
		field.Int64("size").Immutable(),
		field.Int("chunk_count").Immutable(),
		field.Strings("chunk_checksums").Immutable(),
		field.String("received").MaxLen(64),
		field.Enum("state").Values("pending", "queued", "ready", "rejected", "deleted").Default("pending"),
		field.Enum("stage").Values("validate", "scan", "clean", "finish").Default("validate"),
		field.Int64("scan_offset").Default(0),
		field.Int("cleaned_chunks").Default(0),
		field.Strings("clean_checksums"),
		field.String("clean_manifest").MaxLen(64).Default(""),
		field.JSON("edits", [][]int64{}).Optional(),
		field.String("job_key").MaxLen(160).Default(""),
		field.String("reject_code").MaxLen(32).Default(""),
		field.String("container").MaxLen(8).Default(""),
		field.Int64("duration_ms").Default(0),
		field.Int("width").Default(0),
		field.Int("height").Default(0),
		field.String("video_codec").MaxLen(8).Default(""),
		field.String("audio_codec").MaxLen(8).Default(""),
		field.Time("expires_at"),
		field.Time("bound_at").Optional().Nillable(),
		field.Time("created_at").Default(time.Now).Immutable(),
		field.Time("updated_at").Default(time.Now),
		field.Time("purged_at").Optional().Nillable(),
	}
}

// Indexes matches SQL-owned uniqueness and lookup constraints.
func (MediaVideo) Indexes() []ent.Index {
	return []ent.Index{
		index.Fields("user_id", "request_key").Unique().StorageKey("media_video_request"),
		index.Fields("submission_id", "current_slot").Unique().StorageKey("media_video_slot"),
		index.Fields("user_id", "state").StorageKey("media_video_owner"),
		index.Fields("bound_at", "expires_at").StorageKey("media_video_unbound"),
		index.Fields("state", "purged_at", "updated_at").StorageKey("media_video_purge"),
	}
}
