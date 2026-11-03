package payments

import (
	"context"
	"net/http"
	"strings"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

func walletWrite[I, O any](fn func(context.Context, *identity.Principal, I) (O, error)) func(*http.Request, *identity.Principal) (any, error) {
	return func(r *http.Request, p *identity.Principal) (any, error) {
		var input I
		if err := read(r, &input); err != nil {
			return nil, err
		}
		return fn(r.Context(), p, input)
	}
}
func (s *Store) registerWallet(mux *http.ServeMux) {
	type endpoint struct {
		capability string
		handle     func(*http.Request, *identity.Principal) (any, error)
	}
	routes := map[string]endpoint{
		"GET /api/v1/wallet": {"account", func(r *http.Request, p *identity.Principal) (any, error) {
			return s.walletView(r.Context(), p, r.URL.Query().Get("topup"), r.URL.Query().Get("withdrawal"))
		}},
		"GET /api/v1/wallet/balance": {"account", func(r *http.Request, p *identity.Principal) (any, error) {
			return walletBalance(r.Context(), s.client, p.User.ID)
		}},
		"POST /api/v1/wallet/topups":      {"account", walletWrite(s.CreateTopup)},
		"POST /api/v1/wallet/withdrawals": {"account", walletWrite(s.RequestWithdrawal)},
		"GET /api/v1/admin/finance/wallet-settings": {"owner", func(r *http.Request, _ *identity.Principal) (any, error) {
			return walletSettings(r.Context(), s.client)
		}},
		"GET /api/v1/admin/finance/wallet-topups": {"admin", func(r *http.Request, _ *identity.Principal) (any, error) {
			type exception struct {
				ID         string    `json:"id"`
				UserID     string    `json:"user_id"`
				RequestKey string    `json:"request_key"`
				Amount     string    `json:"amount_minor"`
				State      string    `json:"state"`
				CreatedAt  time.Time `json:"created_at"`
			}
			rows, e := walletRows(r.Context(), s.client, "SELECT id,user_id,request_key,amount_minor,state,created_at FROM wallet_topups WHERE state IN ('uncertain','review','terms_review') ORDER BY created_at ASC,id LIMIT 100", nil, func(row scanner) (exception, error) {
				var x exception
				err := row.Scan(&x.ID, &x.UserID, &x.RequestKey, &x.Amount, &x.State, &x.CreatedAt)
				return x, err
			})
			return map[string]any{"topups": rows}, e
		}},
		"POST /api/v1/admin/finance/wallet-settings": {"owner", walletWrite(s.SaveWalletSettings)},
		"GET /api/v1/admin/finance/withdrawals": {"admin", func(r *http.Request, _ *identity.Principal) (any, error) {
			return s.withdrawalQueue(r.Context(), r.URL.Query().Get("after"))
		}},
		"POST /api/v1/admin/finance/withdrawals/{id}/claim": {"admin", func(r *http.Request, p *identity.Principal) (any, error) {
			if err := read(r, &struct{}{}); err != nil {
				return nil, err
			}
			return s.DecideWithdrawal(r.Context(), p, r.PathValue("id"), WalletDecision{}, true)
		}},
		"POST /api/v1/admin/finance/withdrawals/{id}/takeover": {"owner", func(r *http.Request, p *identity.Principal) (any, error) {
			var input WalletTakeover
			if err := read(r, &input); err != nil {
				return nil, err
			}
			return s.TakeOverWithdrawal(r.Context(), p, r.PathValue("id"), input)
		}},
		"POST /api/v1/admin/finance/withdrawals/{id}/decision": {"admin", func(r *http.Request, p *identity.Principal) (any, error) {
			var input WalletDecision
			if err := read(r, &input); err != nil {
				return nil, err
			}
			return s.DecideWithdrawal(r.Context(), p, r.PathValue("id"), input, false)
		}},
	}
	for pattern, route := range routes {
		scope, limit := "payments.write", 60
		if strings.HasPrefix(pattern, "GET ") {
			scope, limit = "payments.read", 1800
		}
		mux.HandleFunc(pattern, s.auth.ProtectRate(route.capability, scope, limit, time.Hour, func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
			w.Header().Set("Cache-Control", "no-store")
			value, err := route.handle(r, p)
			if err != nil {
				return problem(w, err)
			}
			return write(w, value)
		}))
	}
}
