package walletledger_test

import (
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

func TestOwnerPayStopsAfterItsLimit(t *testing.T) {
	var pay walletledger.OwnerPay
	for n := range walletledger.OwnerPayLimit {
		if more, err := pay.Add("101"); err != nil || !more {
			t.Fatal(n, more, err)
		}
	}
	if pay.More || pay.Minor != 101*walletledger.OwnerPayLimit {
		t.Fatalf("exactly the limit is still a full amount: %+v", pay)
	}
	if more, err := pay.Add("101"); err != nil || more || !pay.More || pay.Count != walletledger.OwnerPayLimit {
		t.Fatalf("the payment after the limit: %+v %v", pay, err)
	}
	if _, err := pay.Add("1.5"); err == nil {
		t.Fatal("an amount that is not in cents was added")
	}
}
