package resale

import (
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/accountpricing"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
)

func TestSellerRouteValidation(t *testing.T) {
	t.Parallel()
	commission := &accountpricing.Seller{Rate: "1"}
	for _, test := range []struct {
		name, currency, network string
		valid                   bool
	}{
		{"wallet proceeds", "usd", "wallet", true},
		{"legacy direct route", "usdtbsc", "bsc", false},
		{"generic asset is not a route", "usdt", "bsc", false},
		{"wrong network", "usdtbsc", "trx", false},
		{"unpublished route", "usdttrc20", "trx", false},
		{"case mismatch", "USDTBSC", "bsc", false},
		{"missing", "", "", false},
	} {
		t.Run(test.name, func(t *testing.T) {
			t.Parallel()
			err := validateSellerRoute(SellerTerms{Currency: test.currency, Network: test.network, Commission: commission})
			if test.valid {
				if err != nil {
					t.Fatal(err)
				}
				return
			}
			var invalid *catalog.Invalid
			if !errors.As(err, &invalid) || len(invalid.Issues) != 1 || invalid.Issues[0].Path != "terms.currency" {
				t.Fatal("rejected route must identify the payout selector", err)
			}
			response := httptest.NewRecorder()
			if err = problem(response, err); err != nil {
				t.Fatal(err)
			}
			var body struct {
				Code   string          `json:"code"`
				Issues []catalog.Issue `json:"issues"`
			}
			if err = json.Unmarshal(response.Body.Bytes(), &body); err != nil {
				t.Fatal(err)
			}
			if response.Code != http.StatusUnprocessableEntity || body.Code != "resale_invalid" || len(body.Issues) != 1 || body.Issues[0].Path != "terms.currency" || body.Issues[0].Message == "" {
				t.Fatal("HTTP rejection lost actionable field feedback", response.Body.String())
			}
		})
	}
	if validateSellerRoute(SellerTerms{Currency: "usd", Network: "wallet", Commission: &accountpricing.Seller{Rate: "1.1"}}) == nil {
		t.Fatal("wallet amount converted at a different rate")
	}
}
