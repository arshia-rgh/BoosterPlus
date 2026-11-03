package walletledger_test

import (
	"errors"
	"math"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

func TestPartialRefundClassesConserveAndNeverReverse(t *testing.T) {
	t.Parallel()
	for paid := int64(1); paid <= 97; paid++ {
		for cash := int64(0); cash <= paid; cash++ {
			var priorCash, priorPromo int64
			for refunded := int64(0); refunded <= paid; refunded++ {
				restoredCash, err := walletledger.ProportionalCash(refunded, cash, paid)
				if err != nil {
					t.Fatal(err)
				}
				restoredPromo := refunded - restoredCash
				if restoredCash < priorCash || restoredPromo < priorPromo || restoredCash > cash || restoredPromo > paid-cash {
					t.Fatalf("source reversal or cap breach: paid=%d cash=%d refunded=%d cash=%d promo=%d", paid, cash, refunded, restoredCash, restoredPromo)
				}
				if refunded == paid && (restoredCash != cash || restoredPromo != paid-cash) {
					t.Fatal("full refund failed to restore exact original sources")
				}
				priorCash, priorPromo = restoredCash, restoredPromo
			}
		}
	}
}

func TestRefundProportionAvoidsMultiplicationOverflow(t *testing.T) {
	t.Parallel()
	n, err := walletledger.ProportionalCash(math.MaxInt64-1, math.MaxInt64-1, math.MaxInt64)
	if err != nil || n != math.MaxInt64-2 {
		t.Fatal(n, err)
	}
	for _, values := range [][3]int64{{-1, 1, 1}, {2, 1, 1}, {1, -1, 2}, {1, 3, 2}, {0, 0, 0}} {
		if _, err = walletledger.ProportionalCash(values[0], values[1], values[2]); !errors.Is(err, walletledger.ErrConflict) {
			t.Fatal("invalid source cap accepted", values, err)
		}
	}
}
