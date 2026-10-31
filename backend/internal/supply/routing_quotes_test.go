package supply

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

type readOnlySource struct {
	connection suppliers.Connection
	merchant   string
	cost       suppliers.Decimal
	err        error
	boundError bool
	wrong      bool
	calls      int
}

func (r *readOnlySource) Connection() suppliers.Connection { return r.connection }
func (r *readOnlySource) MerchantID() string               { return r.merchant }
func (r *readOnlySource) QuoteOffer(_ context.Context, p suppliers.Product, _ string, q suppliers.Decimal) (suppliers.Quote, error) {
	r.calls++
	if r.err != nil && !r.boundError {
		return suppliers.Quote{}, r.err
	}
	v := suppliers.Quote{Connection: r.connection, MerchantID: r.merchant, Product: p, Offer: p.Offers[0], Quantity: q, TotalCost: r.cost}
	if r.wrong {
		v.MerchantID = "another-account"
	}
	return v, r.err
}

func TestReadOnlySourceCannotEnableOrReplacePurchases(t *testing.T) {
	s := &Purchaser{enabled: true, now: time.Now}
	r := &readOnlySource{connection: suppliers.FazerProduction, merchant: strings.Repeat("a", 64)}
	if err := s.AddReadOnlyQuotes(r); err != nil {
		t.Fatal(err)
	}
	if !s.MerchantConfigured(r.connection, r.merchant) || s.ConfiguredMerchant(r.connection) != r.merchant || s.CanPurchase(r.connection, r.merchant) || len(s.providers) != 0 {
		t.Fatal("read-only quotes granted buying or lost binding")
	}
	if s.AddReadOnlyQuotes(r) == nil {
		t.Fatal("existing enrollment replaced")
	}
	if s.MerchantConfigured(r.connection, strings.Repeat("b", 64)) {
		t.Fatal("wrong merchant accepted")
	}
	if (&Purchaser{}).AddReadOnlyQuotes(&readOnlySource{connection: suppliers.NexusProduction, merchant: "42"}) == nil {
		t.Fatal("read-only Fazer enrollment replaced Nexus path")
	}
}

func TestRoutingQuotesPreserveExactSourcesAndConservativeStates(t *testing.T) {
	now := time.Date(2026, time.October, 26, 0, 0, 0, 0, time.UTC)
	identity := suppliers.ProductIdentity{GameID: uuid.NewString(), Edition: "MLBB", Benefit: "Diamonds", Units: "86", Region: "Global", Delivery: "code"}
	definition := suppliers.RoutingDefinition{Identity: identity, MarkupBPS: 1500}
	s := &Purchaser{quoters: map[suppliers.Connection]QuoteProvider{}, now: func() time.Time { return now }}
	readers := []*readOnlySource{{connection: suppliers.NexusProduction, merchant: "42", cost: "2"}, {connection: suppliers.FazerProduction, merchant: strings.Repeat("a", 64), cost: "1.5"}}
	for _, r := range readers {
		p := suppliers.Product{ID: "product-" + string(r.connection), GameID: "game", CategoryID: "category", Offers: []suppliers.Offer{{ID: "offer", Cost: r.cost, Available: true, Quantity: suppliers.Quantity{Kind: "one", Min: "1", Max: "1", Step: "1"}}}}
		definition.Candidates = append(definition.Candidates, suppliers.RoutingCandidate{LinkID: uuid.NewString(), Revision: 1, Mapping: suppliers.OfferMapping{Identity: identity, Binding: suppliers.ListingBinding{Connection: r.connection, MerchantID: r.merchant, Product: p, OfferID: "offer"}}})
		s.quoters[r.connection] = r
	}
	if err := suppliers.ValidateRoutingDefinition(definition); err != nil {
		t.Fatal("invalid test definition", err)
	}
	values, err := s.ObserveOffers(t.Context(), definition, "1")
	if err != nil {
		t.Fatal(err)
	}
	comparison, err := suppliers.CompareOffers(values, now)
	if err != nil || comparison.HighestCost != "2" || comparison.Lowest.CandidateID != definition.Candidates[1].LinkID {
		t.Fatal("wrong retail/routing comparison", err)
	}
	beforePaused := readers[1].calls
	readers[1].err = context.DeadlineExceeded
	paused, pauseErr := s.ObserveEligibleOffers(t.Context(), definition, "1", []bool{true, false})
	if pauseErr != nil || readers[1].calls != beforePaused || paused[1].State != suppliers.ObservationPaused || paused[1].TotalCost != "" || paused[0].State != suppliers.ObservationAvailable {
		t.Fatal("paused source was contacted or delayed an eligible quote", pauseErr)
	}
	if _, maskErr := s.ObserveEligibleOffers(t.Context(), definition, "1", []bool{true}); maskErr == nil {
		t.Fatal("incomplete eligibility mask accepted")
	}
	readers[1].err = nil
	rateLimited := fmt.Errorf("read: %w", fazercards.ErrRateLimited)
	for _, test := range []struct {
		name      string
		err       error
		wrong     bool
		state     suppliers.ObservationState
		temporary bool
	}{
		{"requirements", suppliers.ErrChanged, false, suppliers.ObservationReview, false},
		{"malformed", fazercards.ErrEvidence, false, suppliers.ObservationReview, false},
		{"temporary network", fazercards.ErrUnavailable, false, suppliers.ObservationUnknown, true},
		{"rate limited", rateLimited, false, suppliers.ObservationUnknown, true},
		{"timeout", context.DeadlineExceeded, false, suppliers.ObservationUnknown, true},
		{"rejected credentials", fazercards.ErrUnauthorized, false, suppliers.ObservationUnknown, false},
		{"unbound missing endpoint", fazercards.ErrNotFound, false, suppliers.ObservationUnknown, false},
		{"wrong returned merchant", nil, true, suppliers.ObservationUnknown, false},
	} {
		t.Run(test.name, func(t *testing.T) {
			readers[1].err, readers[1].wrong = test.err, test.wrong
			items, e := s.ObserveOffers(t.Context(), definition, "1")
			if e != nil || items[1].State != test.state || items[1].TotalCost != "" || items[1].Temporary != test.temporary {
				t.Fatal("unsafe quote evidence", e, items[1].Temporary)
			}
		})
	}
	for _, test := range []struct {
		name         string
		bound, wrong bool
		state        suppliers.ObservationState
	}{
		{"unbound unavailable", false, false, suppliers.ObservationUnknown},
		{"bound unavailable", true, false, suppliers.ObservationUnavailable},
		{"other merchant unavailable", true, true, suppliers.ObservationUnknown},
	} {
		t.Run(test.name, func(t *testing.T) {
			readers[1].err, readers[1].boundError, readers[1].wrong = suppliers.ErrUnavailable, test.bound, test.wrong
			items, e := s.ObserveOffers(t.Context(), definition, "1")
			if e != nil || items[1].State != test.state || items[1].TotalCost != "" || items[1].Temporary {
				t.Fatal("unavailability lacked exact source evidence", e)
			}
		})
	}
	readers[1].err, readers[1].boundError, readers[1].wrong = errors.Join(suppliers.ErrUnavailable, fazercards.ErrSubscriptionInactive), true, false
	inactive, inactiveErr := s.ObserveOffers(t.Context(), definition, "1")
	if inactiveErr != nil || inactive[1].State != suppliers.ObservationUnavailable || inactive[0].State != suppliers.ObservationAvailable {
		t.Fatal("confirmed inactive subscription suppressed healthy source", inactiveErr)
	}
	remaining, remainingErr := suppliers.CompareOffers(inactive, now)
	if remainingErr != nil || len(remaining.Eligible) != 1 || remaining.Lowest.CandidateID != definition.Candidates[0].LinkID {
		t.Fatal("inactive source remained eligible", remainingErr)
	}
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	before := readers[0].calls
	if _, e := s.ObserveOffers(ctx, definition, "1"); !errors.Is(e, context.Canceled) || readers[0].calls != before {
		t.Fatal("cancelled read issued network", e)
	}
}
