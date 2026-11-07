package fulfillment

import (
	"context"
	"net/http"
	"strconv"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

func payDecisionHandler(fn func(context.Context, *identity.Principal, string, PayDecision) (EarningsView, error)) func(*http.Request, *identity.Principal) (any, error) {
	return func(r *http.Request, p *identity.Principal) (any, error) {
		var input PayDecision
		if err := read(r, &input); err != nil {
			return nil, err
		}
		return fn(r.Context(), p, r.PathValue("id"), input)
	}
}

func (s *Store) registerEarnings(mux *http.ServeMux) {
	type route struct {
		capability string
		handle     func(*http.Request, *identity.Principal) (any, error)
	}
	routes := map[string]route{}
	for _, admin := range []bool{false, true} {
		prefix, capability := "/api/v1/booster/earnings", "booster"
		if admin {
			prefix, capability = "/api/v1/admin/finance/booster-earnings", "admin"
		}
		routes["GET "+prefix] = route{capability, func(r *http.Request, p *identity.Principal) (any, error) {
			return s.EarningsList(r.Context(), p, admin, r.URL.Query().Get("state"), r.URL.Query().Get("user_id"), r.URL.Query().Get("order_id"), r.URL.Query().Get("after"))
		}}
		routes["GET "+prefix+"/{id}"] = route{capability, func(r *http.Request, p *identity.Principal) (any, error) {
			return s.Earnings(r.Context(), p, r.PathValue("id"), admin)
		}}
		routes["GET "+prefix+"/{id}/agreements"] = route{capability, func(r *http.Request, p *identity.Principal) (any, error) {
			before := 0
			if value := r.URL.Query().Get("before"); value != "" {
				var err error
				before, err = strconv.Atoi(value)
				if err != nil {
					return nil, ErrInvalid
				}
			}
			return s.PayAgreements(r.Context(), p, r.PathValue("id"), admin, before)
		}}
	}
	routes["POST /api/v1/booster/earnings/{id}/accept"] = route{"booster", payDecisionHandler(func(ctx context.Context, p *identity.Principal, id string, input PayDecision) (EarningsView, error) {
		return s.AcceptPay(ctx, p, id, input, true)
	})}
	routes["POST /api/v1/booster/earnings/{id}/decline"] = route{"booster", payDecisionHandler(func(ctx context.Context, p *identity.Principal, id string, input PayDecision) (EarningsView, error) {
		return s.AcceptPay(ctx, p, id, input, false)
	})}
	routes["POST /api/v1/admin/finance/booster-earnings/{id}/proposals"] = route{"admin", func(r *http.Request, p *identity.Principal) (any, error) {
		var input PayProposal
		if err := read(r, &input); err != nil {
			return nil, err
		}
		return s.ProposePay(r.Context(), p, r.PathValue("id"), input)
	}}
	routes["POST /api/v1/admin/finance/booster-earnings/{id}/final"] = route{"admin", func(r *http.Request, p *identity.Principal) (any, error) {
		var input PayFinal
		if err := read(r, &input); err != nil {
			return nil, err
		}
		return s.FinalPay(r.Context(), p, r.PathValue("id"), input)
	}}
	routes["POST /api/v1/admin/finance/booster-earnings/{id}/settlement"] = route{"admin", payDecisionHandler(s.SettlePay)}
	routes["POST /api/v1/admin/finance/booster-earnings/{id}/verify-work"] = route{"admin", payDecisionHandler(s.VerifyPayWork)}
	routes["POST /api/v1/admin/finance/booster-earnings/{id}/release"] = route{"admin", payDecisionHandler(s.ReleasePay)}
	routes["POST /api/v1/admin/finance/booster-earnings/{id}/cancel"] = route{"admin", payDecisionHandler(s.CancelPay)}
	for pattern, endpoint := range routes {
		scope, limit := routeRate(pattern, "booster-earnings", 120)
		mux.HandleFunc(pattern, s.auth.ProtectRate(endpoint.capability, scope, limit, time.Hour, func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
			w.Header().Set("Cache-Control", "no-store")
			w.Header().Set("Content-Type", "application/json")
			value, err := endpoint.handle(r, p)
			if err != nil {
				return handleError(w, err)
			}
			return write(w, value)
		}))
	}
}
