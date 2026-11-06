package orderstate

import (
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

func entries(actions ...string) []Entry {
	result := make([]Entry, 0, len(actions))
	for i, action := range actions {
		result = append(result, Entry{ID: action + string(rune('a'+i)), Action: action})
	}
	return result
}

func TestReplayDerivesChangesAndNeverGuesses(t *testing.T) {
	t.Parallel()
	for _, scenario := range []struct {
		name    string
		actions []string
		last    Change
	}{
		{"start", []string{"created", "start"}, Change{"queued", "in_progress"}},
		{"resume", []string{"resume"}, Change{"on_hold", "in_progress"}},
		{"approve", []string{"approve_completion"}, Change{"in_progress", "completed"}},
		{"hold after payment", []string{"payment_verified", "assigned", "hold"}, Change{"queued", "on_hold"}},
		{"hold while working", []string{"start", "progress", "hold"}, Change{"in_progress", "on_hold"}},
		{"reassign while working", []string{"start", "reassigned"}, Change{"in_progress", "on_hold"}},
		{"hold with no history", []string{"hold"}, Change{}},
		{"reassign when already paused", []string{"start", "hold", "reassigned"}, Change{}},
		{"old silent reassignment", []string{"start", "assigned", "assigned", "hold"}, Change{}},
		{"unknown action", []string{"start", "some_future_action", "hold"}, Change{}},
		{"case resolution is unsettled", []string{"start", "case_opened", "case_resolved", "hold"}, Change{}},
		{"paid during a case", []string{"case_opened", "payment_verified", "reassigned"}, Change{}},
		{"status restored by resume", []string{"case_resolved", "resume", "hold"}, Change{"in_progress", "on_hold"}},
		{"case pauses work", []string{"start", "case_opened"}, Change{"in_progress", "on_hold"}},
		{"reversal pauses work", []string{"payment_verified", "payment_reversed"}, Change{"queued", "on_hold"}},
		{"progress has no change", []string{"start", "progress"}, Change{}},
	} {
		rows := entries(scenario.actions...)
		if got := Replay(rows)[rows[len(rows)-1].ID]; got != scenario.last {
			t.Errorf("%s: got %+v, want %+v", scenario.name, got, scenario.last)
		}
	}
}

func TestChangesApplyOnlyToBoostingOrders(t *testing.T) {
	t.Parallel()
	for kind, want := range map[order.Kind]bool{order.KindCustom: true, order.KindPackage: true, order.KindShop: false, order.KindAccount: false} {
		if Applies(kind) != want {
			t.Errorf("%s: got %v", kind, !want)
		}
	}
}

func TestLabelsHideStaffFromOthers(t *testing.T) {
	t.Parallel()
	for _, scenario := range []struct {
		role, alias string
		admin       bool
		want        string
	}{
		{identity.RoleAdmin, "Sam", false, Support},
		{identity.RoleOwner, "Sam", false, Support},
		{identity.RoleAdmin, "Sam", true, "Sam"},
		{identity.RoleAdmin, "", true, Support},
		{identity.RoleBooster, "Alex", false, "Alex"},
		{identity.RoleBooster, "", false, "Assigned booster"},
		{identity.RoleCustomer, "", true, "Customer"},
		{"system", "", false, "PLAYORA"},
	} {
		if got := Label(scenario.role, scenario.alias, scenario.admin); got != scenario.want {
			t.Errorf("%s/%s/%v: got %q", scenario.role, scenario.alias, scenario.admin, got)
		}
	}
}
