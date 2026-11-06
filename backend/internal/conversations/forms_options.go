package conversations

import (
	"context"
	"errors"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountdelivery"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/conversation"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/conversationform"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/fulfillment"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/chataccess"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

// FormPurposeOption gives only choices available in the current conversation.
type FormPurposeOption struct {
	Key          string   `json:"key"`
	Label        string   `json:"label"`
	Modes        []string `json:"modes"`
	MaxHours     int      `json:"max_hours"`
	DefaultHours int      `json:"default_hours"`
	BoosterBound bool     `json:"booster_bound"`
}

// FormPurposeUnavailable says why a purpose someone may expect is not offered.
type FormPurposeUnavailable struct {
	Key     string `json:"key"`
	Reason  string `json:"reason"`
	Message string `json:"message"`
}

// defaultFormHours is the agreed expiry unless a purpose allows less.
const defaultFormHours = 72

// FormOptions is checked again on create; it is not an authorization token.
type FormOptions struct {
	Purposes    []FormPurposeOption      `json:"purposes"`
	Unavailable []FormPurposeUnavailable `json:"unavailable"`
	Booster     bool                     `json:"booster"`
	Open        bool                     `json:"open"`
}

// FormOptions lists the modes and resource-bound purposes currently available to staff.
func (s *Store) FormOptions(ctx context.Context, p *identity.Principal, id string) (FormOptions, error) {
	var result FormOptions
	err := s.auth.AuthorizedTransaction(ctx, p, "admin", false, func(tx *ent.Tx, current *identity.Principal) error {
		result = FormOptions{Purposes: []FormPurposeOption{{Key: "information", Label: "Information", Modes: []string{"request", "share"}, MaxHours: 720, DefaultHours: defaultFormHours}}, Unavailable: []FormPurposeUnavailable{}}
		thread, e := owned(ctx, tx.Client(), current, id, true)
		if e != nil {
			return e
		}
		result.Open = thread.State != "resolved"
		_, e = assignedBooster(ctx, tx.Client(), thread)
		result.Booster = e == nil
		if e != nil && !ent.IsNotFound(e) && !errors.Is(e, identity.ErrForbidden) {
			return e
		}
		for _, candidate := range []FormPurposeOption{{Key: "seller_access", Label: "Seller account access", Modes: []string{"request"}, MaxHours: 720, DefaultHours: defaultFormHours}, {Key: "buyer_access", Label: "Buyer account delivery", Modes: []string{"share"}, MaxHours: 720, DefaultHours: defaultFormHours}} {
			_, e = formResource(ctx, tx.Client(), thread, FormCreate{Purpose: candidate.Key, Mode: candidate.Modes[0], Recipient: "customer", ExpiresAt: s.now().Add(25 * time.Hour)}, s.now())
			var bad *Invalid
			if e != nil {
				if ent.IsNotFound(e) || errors.Is(e, identity.ErrForbidden) || errors.As(e, &bad) {
					continue
				}
				return e
			}
			result.Purposes = append(result.Purposes, candidate)
		}
		access, unavailable, e := gameAccessOption(ctx, tx.Client(), thread)
		if e != nil {
			return e
		}
		if access != nil {
			result.Purposes = append(result.Purposes, *access)
		}
		if unavailable != nil {
			result.Unavailable = append(result.Unavailable, *unavailable)
		}
		return nil
	})
	return result, err
}
func (s *Store) checkedFormView(ctx context.Context, c *ent.Client, row *ent.ConversationForm, thread *ent.Conversation, p *identity.Principal, admin bool, now time.Time) (FormView, error) {
	result, err := formView(row, thread, p, admin, now)
	if err != nil {
		return result, err
	}
	if err = formOperationalAccess(ctx, c, thread, row); err != nil {
		if !ent.IsNotFound(err) && !errors.Is(err, identity.ErrForbidden) {
			return result, err
		}
		result.CanRespond = false
		result.CanReveal = false
	}
	if result.CanReveal {
		_, err = chataccess.Bundle(ctx, c, row.ID, now)
		if ent.IsNotFound(err) {
			result.CanReveal = false
		} else if err != nil {
			return result, err
		}
	}
	if row.Purpose == conversationform.PurposeBuyerAccess {
		delivered, e := c.AccountDelivery.Query().Where(accountdelivery.FormIDEQ(row.ID), accountdelivery.StateIn("delivered", "acknowledged")).Exist(ctx)
		if e != nil {
			return result, e
		}
		if !admin && !delivered {
			result.CanReveal = false
		}
		if delivered {
			result.CanCancel = false
		}
	}
	return result, nil
}

// gameAccessOption offers sign-in forms only where they can count, and otherwise
// says why. Threads with no boosting order have nothing to explain.
func gameAccessOption(ctx context.Context, c *ent.Client, thread *ent.Conversation) (*FormPurposeOption, *FormPurposeUnavailable, error) {
	id := threadOrder(thread)
	if id == "" {
		return nil, nil, nil
	}
	row, err := c.Order.Get(ctx, id)
	if err != nil {
		return nil, nil, err
	}
	if row.Kind != "custom" && row.Kind != "package" {
		return nil, nil, nil
	}
	missing := func(reason, message string) (*FormPurposeOption, *FormPurposeUnavailable, error) {
		return nil, &FormPurposeUnavailable{"game_access", reason, message}, nil
	}
	if _, err = formPaidOrder(ctx, c, id, thread.UserID); err != nil {
		switch {
		case errors.Is(err, errServiceHold):
			return missing("open_case", "Paused by an open service case.")
		case errors.Is(err, identity.ErrForbidden):
			return missing("order_not_active", "This order isn't active, so it can't take a sign-in form.")
		}
		return nil, nil, err
	}
	work, err := c.Fulfillment.Query().Where(fulfillment.OrderIDEQ(id)).Only(ctx)
	if ent.IsNotFound(err) {
		return missing("no_booster", "No booster is assigned yet.")
	}
	if err != nil {
		return nil, nil, err
	}
	if work.Mode != "account" {
		return missing("play_together", "This is a play-together order, so the booster doesn't need game sign-in.")
	}
	if thread.Kind != conversation.KindFulfillment {
		return missing("use_shared_chat", "Send sign-in forms from this order's shared chat.")
	}
	if !thread.BoosterShared {
		return missing("chat_paused", "The booster's access to this chat is paused.")
	}
	if _, err = assignedBooster(ctx, c, thread); err != nil {
		if ent.IsNotFound(err) || errors.Is(err, identity.ErrForbidden) {
			return missing("no_booster", "That booster is no longer eligible; choose another.")
		}
		return nil, nil, err
	}
	hours, err := formSecretHours(row)
	if err != nil {
		return nil, nil, err
	}
	if hours < 1 || hours > 720 {
		return missing("not_available", "This order's service doesn't allow game sign-in.")
	}
	return &FormPurposeOption{Key: "game_access", Label: "Boosting account access", Modes: []string{"request"}, MaxHours: hours, DefaultHours: min(defaultFormHours, hours), BoosterBound: true}, nil, nil
}
