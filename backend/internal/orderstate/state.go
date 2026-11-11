// Package orderstate derives readable status changes from the immutable order
// event log. Nothing here is stored, so it needs no migration, and an unsettled
// history yields no change rather than a guess.
package orderstate

import (
	"context"
	"slices"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/orderevent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

// Support is how customers and boosters always see administrators.
const Support = "PLAYORA support"

// Change is one status move, using raw order states for one client label map.
type Change struct{ From, To string }

// Entry is the part of an event that replay reads.
type Entry struct{ ID, Action string }

// Applies limits changes to boosting orders. Shop rows also write
// approve_completion, with a meaning customers see differently.
func Applies(kind order.Kind) bool {
	return kind == order.KindCustom || kind == order.KindPackage
}

// neutral actions are known never to change an order's state.
var neutral = []string{
	"created", "revised", "quote_issued", "progress", "estimate", "delivery_forecast", "submit_completion", "return_completion",
	"proof_published", "handoff_updated", "session_proposed", "session_confirm", "session_cancel", "session_attended",
	"session_no_show", "case_updated", "refund_updated", "refund_confirmed",
}

// Replay walks one order's events in version order and maps event IDs to changes.
func Replay(entries []Entry) map[string]Change {
	result := map[string]Change{}
	state, assigned, caseOpen := "", false, false
	pause := func(id string) {
		if state != "" && state != "on_hold" {
			result[id] = Change{state, "on_hold"}
		}
		state = "on_hold"
	}
	for _, entry := range entries {
		switch entry.Action {
		case "start":
			result[entry.ID] = Change{"queued", "in_progress"}
			state = "in_progress"
		case "resume":
			result[entry.ID] = Change{"on_hold", "in_progress"}
			state = "in_progress"
		case "approve_completion":
			result[entry.ID] = Change{"in_progress", "completed"}
			state = "completed"
		case "hold", "reassigned":
			pause(entry.ID)
			assigned = true
		case "assigned":
			// Before the reassigned action existed, a later assignment could
			// pause the order silently, so only the first one is known neutral.
			if assigned {
				state = ""
			}
			assigned = true
		case "payment_verified":
			state = "queued"
			if caseOpen {
				state = "on_hold"
			}
		case "payment_reversed":
			pause(entry.ID)
		case "case_opened":
			caseOpen = true
			if state == "queued" || state == "in_progress" {
				pause(entry.ID)
			}
		case "case_resolved":
			caseOpen = false
			state = ""
		default:
			if !slices.Contains(neutral, entry.Action) {
				state = ""
			}
		}
	}
	return result
}

// maxReplay bounds the read; events beyond it read as a sentence with no change.
const maxReplay = 5000

// History replays the prefix needed to explain status changes in the requested events.
func History(ctx context.Context, c *ent.Client, id string, requested ...*ent.OrderEvent) (map[string]Change, error) {
	through := 0
	for _, event := range requested {
		switch event.Action {
		case "start", "resume", "approve_completion", "hold", "reassigned", "payment_reversed", "case_opened":
			through = max(through, event.Version)
		}
	}
	if through == 0 {
		return nil, nil
	}
	rows, err := c.OrderEvent.Query().Where(orderevent.OrderIDEQ(id), orderevent.VersionLTE(through)).Order(ent.Asc(orderevent.FieldVersion)).Limit(maxReplay).Select(orderevent.FieldID, orderevent.FieldAction).All(ctx)
	if err != nil {
		return nil, err
	}
	entries := make([]Entry, 0, len(rows))
	for _, row := range rows {
		entries = append(entries, Entry{row.ID, row.Action})
	}
	return Replay(entries), nil
}

// Kind groups a stored role for presentation. Anything unknown reads as support,
// so a staff role can never be taken for a customer or a booster.
func Kind(role string) string {
	switch role {
	case identity.RoleCustomer:
		return "customer"
	case identity.RoleBooster:
		return "booster"
	case "system":
		return "system"
	}
	return "support"
}

// Label names who acted. Only administrators see other staff's aliases.
func Label(role, alias string, admin bool) string {
	switch Kind(role) {
	case "customer":
		return "Customer"
	case "system":
		return "PLAYORA"
	case "booster":
		if alias != "" {
			return alias
		}
		return "Assigned booster"
	}
	if admin && alias != "" {
		return alias
	}
	return Support
}
