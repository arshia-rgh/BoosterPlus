package payments

import (
	"errors"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

// Security review round 1 (#570): only the claimer of a processing request
// receives its receiving address and memo.
func TestForClaimerBlanksOtherStaff(t *testing.T) {
	rows := []WalletWithdrawal{
		{ID: "mine", State: "processing", ClaimedBy: "me", Address: "a", Memo: "m"},
		{ID: "theirs", State: "processing", ClaimedBy: "other", Address: "a", Memo: "m"},
		{ID: "pending", State: "pending", Address: "a", Memo: "m"},
		{ID: "done", State: "completed", ClaimedBy: "me", Address: "a", Memo: "m"},
	}
	forClaimer(rows, "me")
	for _, row := range rows {
		if want := row.ID == "mine"; (row.Address != "" || row.Memo != "") != want {
			t.Fatal("receiving address visibility", row.ID, row.Address, row.Memo)
		}
	}
}

// Security review round 2: claim, takeover and decision responses follow the
// same rule, so replaying a finished decision returns no address.
func TestClaimerViewSingleRow(t *testing.T) {
	p := &identity.Principal{User: &ent.User{ID: "me"}}
	view := func(row WalletWithdrawal, cause error) (WalletWithdrawal, error) {
		t.Helper()
		value, err := claimerView(p)(row, cause)
		shown, ok := value.(WalletWithdrawal)
		if !ok {
			t.Fatalf("claimer view returned %T", value)
		}
		return shown, err
	}
	claimed, err := view(WalletWithdrawal{State: "processing", ClaimedBy: "me", Address: "a"}, nil)
	if claimed.Address != "a" || err != nil {
		t.Fatal("claimed row", claimed, err)
	}
	finished, err := view(WalletWithdrawal{State: "failed", ClaimedBy: "me", Address: "a", Memo: "m"}, errors.New("conflict"))
	if finished.Address != "" || finished.Memo != "" || err == nil {
		t.Fatal("finished row", finished, err)
	}
}
