package conversations

import (
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

func TestStaffLabelsKeepAssignedBoosterDistinctAndAliases(t *testing.T) {
	for _, scenario := range []struct{ role, alias, want string }{
		{identity.RoleBooster, "", "Assigned booster"},
		{identity.RoleAdmin, "", "PLAYORA support"},
		{identity.RoleOwner, "", "PLAYORA support"},
		{identity.RoleBooster, "Rank specialist", "Rank specialist"},
		{identity.RoleAdmin, "Support lead", "Support lead"},
	} {
		if got := staffLabel(scenario.role, scenario.alias); got != scenario.want {
			t.Errorf("role %s: got %q, want %q", scenario.role, got, scenario.want)
		}
	}
}

func TestSenderNameForStaffNeverFallsBackToEmail(t *testing.T) {
	erased := time.Now()
	for _, scenario := range []struct {
		name    string
		account *ent.User
		stored  string
		want    string
	}{
		{"display name wins over a support label", &ent.User{DisplayName: " Sam Rivera ", StaffAlias: "Support lead", Email: "sam@example.test"}, "Support lead", "Sam Rivera"},
		{"alias when there is no display name", &ent.User{StaffAlias: "Rank specialist", Email: "rank@example.test"}, "Assigned booster", "Rank specialist"},
		{"nameless account keeps the stored label", &ent.User{Email: "buyer@example.test"}, "Customer", "Customer"},
		{"erased account", &ent.User{DisplayName: "Left over", Email: "x@deleted.invalid", DeletedAt: &erased}, "Customer", removedAccount},
		{"missing account keeps the stored label", nil, "PLAYORA support", "PLAYORA support"},
	} {
		if got := senderName(scenario.account, scenario.stored); got != scenario.want {
			t.Errorf("%s: got %q, want %q", scenario.name, got, scenario.want)
		}
	}
}
