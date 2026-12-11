package communication

import (
	"context"
	"errors"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/conversation"
)

// ErrSharedThreadRace reports that another transaction created the thread first.
var ErrSharedThreadRace = errors.New("shared order chat created concurrently")

// EnsureSharedThread returns an order's one shared chat, creating it if missing.
// It never changes an existing thread, so a chat staff paused stays paused, and
// it never reuses private support history.
func EnsureSharedThread(ctx context.Context, tx *ent.Tx, row *ent.Order, actor, digest string, now time.Time) (*ent.Conversation, bool, error) {
	existing, err := tx.Conversation.Query().Where(conversation.FulfillmentOrderIDEQ(row.ID)).Only(ctx)
	if err == nil {
		return existing, false, nil
	}
	if !ent.IsNotFound(err) {
		return nil, false, err
	}
	key, err := uuid.NewV7()
	if err != nil {
		return nil, false, err
	}
	created, err := tx.Conversation.Create().SetID(key.String()).SetUserID(row.UserID).SetKind(conversation.KindFulfillment).SetFulfillmentOrderID(row.ID).SetBoosterShared(true).SetSubject("Order chat and proof").SetSlug(row.Slug).SetRequestKey(uuid.NewString()).SetRequestHash(digest).SetCreatedBy(actor).SetCreatedAt(now).SetStateChangedAt(now).SetUpdatedAt(now).SetPublicUpdatedAt(now).Save(ctx)
	if ent.IsConstraintError(err) {
		return nil, false, ErrSharedThreadRace
	}
	if err != nil {
		return nil, false, err
	}
	return created, true, nil
}
