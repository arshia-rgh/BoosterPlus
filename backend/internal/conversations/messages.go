package conversations

import (
	"context"
	"encoding/json"
	"errors"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/conversation"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/conversationmessage"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/conversationread"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/user"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/media"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/orderstate"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
)

func messageView(row *ent.ConversationMessage, admin bool, viewerID string) Message {
	result := Message{FormID: row.FormID, Purpose: string(row.Purpose), Attachments: row.Attachments, ID: row.ID, Sequence: row.Sequence, SenderLabel: row.SenderLabel, SenderRole: row.SenderRole, SenderKind: senderKind(row.SenderRole), Mine: row.SenderID == viewerID, Visibility: string(row.Visibility), Body: row.Body, CreatedAt: row.CreatedAt}
	if admin {
		result.SenderID = row.SenderID
		return result
	}
	// Older rows stored an administrator's alias, which only staff may see.
	if result.SenderKind == "support" {
		result.SenderLabel = orderstate.Support
	}
	if row.PublicSequence != nil {
		result.Sequence = *row.PublicSequence
		if row.SenderRole != "customer" {
			result.SenderRole = "staff"
		}
	}
	return result
}

// removedAccount matches the label privacy erasure stores on the sender's messages.
const removedAccount = "Removed account"

// staffNames gives staff each sender's current name, read from the account rather than the stored label.
// Only staff responses pass through here; customers and boosters keep the stored label.
func staffNames(ctx context.Context, client *ent.Client, messages []Message) error {
	ids := make([]string, 0, len(messages))
	for _, message := range messages {
		if message.SenderID != "" {
			ids = append(ids, message.SenderID)
		}
	}
	if len(ids) == 0 {
		return nil
	}
	rows, err := client.User.Query().Where(user.IDIn(ids...)).Select(user.FieldID, user.FieldDisplayName, user.FieldStaffAlias, user.FieldDeletedAt).All(ctx)
	if err != nil {
		return err
	}
	accounts := make(map[string]*ent.User, len(rows))
	for _, row := range rows {
		accounts[row.ID] = row
	}
	for i := range messages {
		messages[i].SenderLabel = senderName(accounts[messages[i].SenderID], messages[i].SenderLabel)
	}
	return nil
}

// senderName never falls back to an e-mail address; a missing or nameless account keeps the stored label.
func senderName(account *ent.User, stored string) string {
	switch {
	case account == nil:
		return stored
	case account.DeletedAt != nil:
		return removedAccount
	case strings.TrimSpace(account.DisplayName) != "":
		return strings.TrimSpace(account.DisplayName)
	case strings.TrimSpace(account.StaffAlias) != "":
		return strings.TrimSpace(account.StaffAlias)
	}
	return stored
}

func senderKind(role string) string {
	if kind := orderstate.Kind(role); kind != "system" {
		return kind
	}
	return "support"
}

// Messages pages persisted visible messages; internal notes cannot influence customer pagination.
func (s *Store) Messages(ctx context.Context, p *identity.Principal, id string, admin bool, after int) (Messages, error) {
	result := Messages{Messages: []Message{}}
	p, err := s.auth.Recheck(ctx, p, capability(admin))
	if err != nil {
		return result, err
	}
	row, err := owned(ctx, s.client, p, id, admin)
	if err != nil {
		return result, err
	}
	if after < 0 {
		return result, ErrConflict
	}
	query := s.client.ConversationMessage.Query().Where(conversationmessage.ConversationIDEQ(id)).Limit(51)
	if admin {
		result.Latest = row.Sequence
		query.Where(conversationmessage.SequenceGT(after)).Order(ent.Asc(conversationmessage.FieldSequence))
	} else {
		result.Latest = row.PublicSequence
		query.Where(conversationmessage.VisibilityEQ(conversationmessage.VisibilityPublic), conversationmessage.PublicSequenceGT(after)).Order(ent.Asc(conversationmessage.FieldPublicSequence))
	}
	rows, err := query.All(ctx)
	if err != nil {
		return result, err
	}
	if len(rows) > 50 {
		result.Next = messageView(rows[49], admin, p.User.ID).Sequence
		rows = rows[:50]
	}
	for _, message := range rows {
		result.Messages = append(result.Messages, messageView(message, admin, p.User.ID))
	}
	if admin {
		err = staffNames(ctx, s.client, result.Messages)
	}
	return result, err
}

// Send makes the message, counters, audit and activity notice one atomic effect.
func (s *Store) Send(ctx context.Context, p *identity.Principal, id string, admin bool, input SendInput) (Message, error) {
	key, err := uuid.Parse(input.RequestKey)
	if err != nil {
		return Message{}, invalid("request_key", "Use a UUID retry key.")
	}
	input.RequestKey = key.String()
	input.Body = strings.TrimSpace(input.Body)
	if !text(input.Body, 1, 4000) {
		return Message{}, invalid("body", "Write a message of 1–4,000 characters. Use the secure credential workflow for secrets.")
	}
	if input.Visibility != "public" && input.Visibility != "internal" {
		return Message{}, ErrConflict
	}
	if input.Visibility == "internal" && !admin {
		return Message{}, identity.ErrForbidden
	}
	if input.Purpose == "message" {
		input.Purpose = ""
	}
	if input.Purpose != "" && input.Purpose != "proof" {
		return Message{}, ErrConflict
	}
	raw, err := json.Marshal(input)
	if err != nil {
		return Message{}, err
	}
	digest := s.auth.RequestDigest("conversation-message", raw)
	var result Message
	err = s.auth.AuthorizedTransaction(ctx, p, capability(admin), admin && input.Purpose == "proof", func(tx *ent.Tx, current *identity.Principal) error {
		row, e := owned(ctx, tx.Client(), current, id, admin)
		if e != nil {
			return e
		}
		if input.Purpose == "proof" {
			if len(input.Attachments) == 0 || (!admin && current.User.ID == row.UserID) {
				return identity.ErrForbidden
			}
			if row.Kind == conversation.KindFulfillment {
				if input.Visibility != "public" {
					return identity.ErrForbidden
				}
			} else {
				// Shop recovery proof is an operational record. The customer
				// receives the same success result as automatic fulfillment.
				if !admin || input.Visibility != "internal" {
					return identity.ErrForbidden
				}
				if e = shop.AuthorizeProofPublication(ctx, tx, current, row); e != nil {
					if errors.Is(e, shop.ErrConflict) || errors.Is(e, shop.ErrInvalid) {
						return ErrConflict
					}
					return e
				}
			}
		}
		staffSender := admin || current.User.ID != row.UserID
		existing, e := tx.ConversationMessage.Query().Where(conversationmessage.ConversationIDEQ(id), conversationmessage.SenderIDEQ(current.User.ID), conversationmessage.RequestKeyEQ(input.RequestKey)).Only(ctx)
		if e == nil {
			if existing.RequestHash != digest || !admin && existing.Visibility == conversationmessage.VisibilityInternal {
				return ErrConflict
			}
			result = messageView(existing, admin, current.User.ID)
			return nil
		}
		if !ent.IsNotFound(e) {
			return e
		}
		if row.Version >= 2147483646 || row.Sequence >= 2147483646 {
			return ErrConflict
		}
		now := s.now().UTC()
		label, role := "Customer", "customer"
		if staffSender {
			label = staffLabel(current.User.Role, current.User.StaffAlias)
			role = current.User.Role
		}
		create := tx.ConversationMessage.Create().SetConversationID(id).SetSenderID(current.User.ID).SetSenderRole(role).SetSenderLabel(label).SetVisibility(conversationmessage.Visibility(input.Visibility)).SetSequence(row.Sequence + 1).SetRequestKey(input.RequestKey).SetRequestHash(digest).SetBody(input.Body).SetAttachments(input.Attachments).SetCreatedAt(now)
		if input.Purpose == "proof" {
			create.SetPurpose(conversationmessage.PurposeProof)
		}
		update := tx.Conversation.Update().Where(conversation.IDEQ(id), conversation.VersionEQ(row.Version)).AddVersion(1).AddSequence(1).SetUpdatedAt(now)
		if input.Visibility == "public" {
			create.SetPublicSequence(row.PublicSequence + 1)
			update.AddPublicSequence(1).AddPublicVersion(1).SetPublicUpdatedAt(now)
			next := conversation.StateOpen
			if staffSender {
				next = conversation.StateWaiting
			}
			update.SetState(next)
			if next != row.State {
				update.SetStateChangedAt(now)
			}
		}
		message, e := create.Save(ctx)
		if e != nil {
			return e
		}
		if e = media.Bind(ctx, tx, current, id, input.Visibility, message.ID, input.Attachments); e != nil {
			if errors.Is(e, media.ErrInvalid) || errors.Is(e, media.ErrConflict) {
				return invalid("attachments", "Choose ready images uploaded for this conversation and audience.")
			}
			return e
		}
		count, e := update.Save(ctx)
		if e != nil {
			return e
		}
		if count != 1 {
			return ErrConflict
		}
		if e = s.notifyMessage(ctx, tx, current, row, message, admin); e != nil {
			return e
		}
		action := "conversation_message"
		if input.Purpose == "proof" {
			if row.Kind == conversation.KindFulfillment {
				action = "fulfillment_proof_published"
				if e = s.recordProof(ctx, tx, current, row); e != nil {
					return e
				}
			} else {
				action = "shop_delivery_proof_published"
			}
		}
		if e = audit(ctx, tx, current, id, action, now); e != nil {
			return e
		}
		result = messageView(message, admin, current.User.ID)
		return nil
	})
	if err != nil {
		return Message{}, err
	}
	if admin {
		// The message is already committed: on a lookup error keep the stored label rather than invite a resend.
		one := []Message{result}
		if staffNames(ctx, s.client, one) == nil {
			result = one[0]
		}
	}
	return result, nil
}

// Read advances only the observed audience's cursor, never a hidden/future message.
func (s *Store) Read(ctx context.Context, p *identity.Principal, id string, admin bool, sequence int) error {
	if sequence < 0 {
		return ErrConflict
	}
	return s.auth.AuthorizedTransaction(ctx, p, capability(admin), false, func(tx *ent.Tx, current *identity.Principal) error {
		row, err := owned(ctx, tx.Client(), current, id, admin)
		if err != nil {
			return err
		}
		maximum := row.PublicSequence
		if admin {
			maximum = row.Sequence
		}
		if sequence > maximum {
			return ErrConflict
		}
		marker, err := tx.ConversationRead.Query().Where(conversationread.ConversationIDEQ(id), conversationread.UserIDEQ(current.User.ID), conversationread.AudienceEQ(audience(admin))).Only(ctx)
		if ent.IsNotFound(err) {
			_, err = tx.ConversationRead.Create().SetConversationID(id).SetUserID(current.User.ID).SetAudience(audience(admin)).SetSequence(sequence).Save(ctx)
			return err
		}
		if err != nil {
			return err
		}
		if marker.Sequence >= sequence {
			return nil
		}
		_, err = tx.ConversationRead.UpdateOneID(marker.ID).SetSequence(sequence).Save(ctx)
		return err
	})
}

// Tick compares only the audience-visible revision; streams never carry messages.
func (s *Store) Tick(ctx context.Context, p *identity.Principal, id string, admin bool) (int, error) {
	current, err := s.auth.Recheck(ctx, p, capability(admin))
	if err != nil {
		return 0, err
	}
	row, err := owned(ctx, s.client, current, id, admin)
	if err != nil {
		return 0, err
	}
	if admin {
		return row.Version, nil
	}
	return row.PublicVersion, nil
}

// StreamDuration stays below the server write timeout and proxies can reconnect.
const StreamDuration = 8 * time.Second

// History reads the latest bounded window or earlier history in display order.
func (s *Store) History(ctx context.Context, p *identity.Principal, id string, admin bool, before int) (Messages, error) {
	result := Messages{Messages: []Message{}}
	p, err := s.auth.Recheck(ctx, p, capability(admin))
	if err != nil {
		return result, err
	}
	row, err := owned(ctx, s.client, p, id, admin)
	if err != nil {
		return result, err
	}
	if before < 0 {
		return result, ErrConflict
	}
	q := s.client.ConversationMessage.Query().Where(conversationmessage.ConversationIDEQ(id)).Limit(51)
	if admin {
		result.Latest = row.Sequence
		q.Order(ent.Desc(conversationmessage.FieldSequence))
		if before > 0 {
			q.Where(conversationmessage.SequenceLT(before))
		}
	} else {
		result.Latest = row.PublicSequence
		q.Where(conversationmessage.VisibilityEQ(conversationmessage.VisibilityPublic)).Order(ent.Desc(conversationmessage.FieldPublicSequence))
		if before > 0 {
			q.Where(conversationmessage.PublicSequenceLT(before))
		}
	}
	rows, err := q.All(ctx)
	if err != nil {
		return result, err
	}
	if len(rows) > 50 {
		result.Next = messageView(rows[49], admin, p.User.ID).Sequence
		rows = rows[:50]
	}
	slices.Reverse(rows)
	for _, message := range rows {
		result.Messages = append(result.Messages, messageView(message, admin, p.User.ID))
	}
	if admin {
		err = staffNames(ctx, s.client, result.Messages)
	}
	return result, err
}
