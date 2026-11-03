package supply

import (
	"context"
	"encoding/hex"
	"slices"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/conversationmessage"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/mediafile"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

// resolutionProof accepts only staff-authored, internal, scanned proof images
// attached to this customer's exact order. Arbitrary IDs and text are not proof.
func resolutionProof(ctx context.Context, tx *ent.Tx, row *ent.Order, id string) error {
	message, err := tx.ConversationMessage.Get(ctx, id)
	if err != nil {
		return err
	}
	if !slices.Contains([]string{identity.RoleOwner, identity.RoleAdmin}, message.SenderRole) || message.Visibility != conversationmessage.VisibilityInternal || message.Purpose != conversationmessage.PurposeProof || len(message.Attachments) < 1 || len(message.Attachments) > 4 {
		return ErrConflict
	}
	thread, err := tx.Conversation.Get(ctx, message.ConversationID)
	if err != nil {
		return err
	}
	if thread.OrderID == nil || *thread.OrderID != row.ID || thread.UserID != row.UserID {
		return ErrConflict
	}
	seen := map[string]bool{}
	for _, id := range message.Attachments {
		if !validID(id) || seen[id] {
			return ErrConflict
		}
		seen[id] = true
		file, e := tx.MediaFile.Get(ctx, id)
		if e != nil {
			return e
		}
		digest, e := hex.DecodeString(file.CleanChecksum)
		if e != nil || len(digest) != 32 || file.CleanSize < 1 || !slices.Contains([]string{"image/png", "image/jpeg", "image/webp"}, file.CleanContentType) || file.State != mediafile.StateReady || file.Visibility != mediafile.VisibilityInternal || file.UserID != message.SenderID || file.ConversationID != thread.ID || file.MessageID == nil || *file.MessageID != message.ID {
			return ErrConflict
		}
	}
	return nil
}
