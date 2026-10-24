package resale

import (
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/accountpricing"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/orders"
)

func TestSellerPayoutFiguresMustMatchAcceptedTermsAndBuyerContract(t *testing.T) {
	at := time.Date(2026, 10, 24, 0, 0, 0, 0, time.UTC)
	original, err := accountpricing.SellerPrice("1175", "2", "synthetic original rate", at)
	if err != nil {
		t.Fatal(err)
	}
	terms := SellerTerms{Model: "consignment", Commission: &original, Amount: original.NetAmount, Currency: "usdttrc20", Network: "trx"}
	figures, err := sellerFigures(terms, 10)
	if err != nil {
		t.Fatal(err)
	}
	commercial := orders.Commercial{Currency: "USD", SubtotalMinor: "1234", AmountMinor: "1110", AccountPrice: &figures.OriginalBuyer, AccountDiscounted: &figures.Buyer,
		PriceAdjustment: &discounts.Adjustment{Source: "seller", PercentOff: figures.PercentOff, OriginalMinor: "1234", AmountOffMinor: "124"}}
	if !sellerFiguresMatchContract(terms, 10, figures, commercial) {
		t.Fatal("the exact seller-consented figures must remain eligible")
	}
	for _, tc := range []struct{ name, base, rate string }{
		{"changed original conversion rate", figures.Seller.BaseMinor, "3"},
		{"changed discounted base", "1100", figures.Seller.Rate},
	} {
		t.Run(tc.name, func(t *testing.T) {
			altered := figures
			altered.Seller, err = accountpricing.SellerPrice(tc.base, tc.rate, original.RateSource, original.QuotedAt)
			if err != nil || !altered.Seller.Valid(altered.Seller.NetAmount) {
				t.Fatal("fixture must remain mathematically self-consistent", err)
			}
			if sellerFiguresMatchContract(terms, 10, altered, commercial) {
				t.Fatal("self-consistent payout math is not consent to a different rate/base")
			}
		})
	}
	for _, tc := range []struct {
		name   string
		change func(*orders.Commercial)
	}{
		{"charged amount", func(c *orders.Commercial) { c.AmountMinor = "1111" }},
		{"original amount", func(c *orders.Commercial) { c.SubtotalMinor = "1235" }},
		{"buyer snapshot", func(c *orders.Commercial) { c.AccountDiscounted = &figures.OriginalBuyer }},
		{"missing buyer snapshot", func(c *orders.Commercial) { c.AccountDiscounted = nil }},
		{"captured saving", func(c *orders.Commercial) { c.PriceAdjustment.AmountOffMinor = "1" }},
		{"captured percent", func(c *orders.Commercial) { c.PriceAdjustment.PercentOff = 50 }},
	} {
		t.Run(tc.name, func(t *testing.T) {
			altered := commercial
			adjustment := *commercial.PriceAdjustment
			altered.PriceAdjustment = &adjustment
			tc.change(&altered)
			if sellerFiguresMatchContract(terms, 10, figures, altered) {
				t.Fatal("the payout must bind to the exact captured buyer contract")
			}
		})
	}
}
