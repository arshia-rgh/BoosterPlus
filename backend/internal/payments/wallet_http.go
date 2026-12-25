package payments

import (
	"context"
	"net/http"
	"strings"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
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
		"GET /api/v1/orders/{id}/wallet-funding": {"account", func(r *http.Request, p *identity.Principal) (any, error) {
			return s.PreviewWalletFunding(r.Context(), p, r.PathValue("id"), r.URL.Query().Get("contract_id"))
		}},
		"GET /api/v1/wallet": {"account", func(r *http.Request, p *identity.Principal) (any, error) {
			return s.walletView(r.Context(), p, r.URL.Query().Get("topup"), r.URL.Query().Get("withdrawal"))
		}},
		"GET /api/v1/wallet/balance": {"account", func(r *http.Request, p *identity.Principal) (any, error) {
			return walletBalance(r.Context(), s.client, p.User.ID)
		}},
		"POST /api/v1/wallet/topups":      {"account", walletWrite(s.CreateTopup)},
		"POST /api/v1/wallet/withdrawals": {"account", walletWrite(s.RequestWithdrawal)},
		"GET /api/v1/wallet/grants/{id}": {"account", func(r *http.Request, p *identity.Principal) (any, error) {
			return s.GrantReceipt(r.Context(), p, "", r.PathValue("id"), false)
		}},
		"GET /api/v1/wallet/activity": {"account", func(r *http.Request, p *identity.Principal) (any, error) {
			return s.ownActivity(r.Context(), p, "account", r.URL.Query().Get("after"), "")
		}},
		"GET /api/v1/wallet/activity/{entry}": {"account", func(r *http.Request, p *identity.Principal) (any, error) {
			return s.ActivityEntry(r.Context(), p, "", r.PathValue("entry"), false)
		}},
		"GET /api/v1/booster/wallet": {"booster", func(r *http.Request, p *identity.Principal) (any, error) {
			return s.walletViewPortal(r.Context(), p, "", r.URL.Query().Get("withdrawal"), "booster")
		}},
		"GET /api/v1/booster/wallet/balance": {"booster", func(r *http.Request, p *identity.Principal) (any, error) {
			return walletBalance(r.Context(), s.client, p.User.ID)
		}},
		"POST /api/v1/booster/wallet/withdrawals": {"booster", walletWrite(s.RequestBoosterWithdrawal)},
		"GET /api/v1/booster/wallet/activity": {"booster", func(r *http.Request, p *identity.Principal) (any, error) {
			return s.ownActivity(r.Context(), p, "booster", r.URL.Query().Get("after"), "")
		}},
		"GET /api/v1/booster/wallet/activity/{entry}": {"booster", func(r *http.Request, p *identity.Principal) (any, error) {
			return s.ActivityEntry(r.Context(), p, "", r.PathValue("entry"), false)
		}},
		"GET /api/v1/admin/finance/wallets/{user}": {"admin", func(r *http.Request, p *identity.Principal) (any, error) {
			return s.InspectWallet(r.Context(), p, r.PathValue("user"))
		}},
		"POST /api/v1/admin/finance/wallets/{user}/grants": {"owner", func(r *http.Request, p *identity.Principal) (any, error) {
			var input WalletGrantInput
			if err := read(r, &input); err != nil {
				return nil, err
			}
			return s.GrantWallet(r.Context(), p, r.PathValue("user"), input)
		}},
		"GET /api/v1/admin/finance/wallets/{user}/grants/{id}": {"admin", func(r *http.Request, p *identity.Principal) (any, error) {
			return s.GrantReceipt(r.Context(), p, r.PathValue("user"), r.PathValue("id"), true)
		}},
		"GET /api/v1/admin/finance/wallets/{user}/activity": {"admin", func(r *http.Request, _ *identity.Principal) (any, error) {
			return walletActivity(r.Context(), s.client, activityFilter{User: r.PathValue("user"), After: r.URL.Query().Get("after")}, true)
		}},
		"GET /api/v1/admin/finance/wallets/{user}/activity/{entry}": {"admin", func(r *http.Request, p *identity.Principal) (any, error) {
			return s.ActivityEntry(r.Context(), p, r.PathValue("user"), r.PathValue("entry"), true)
		}},
		"GET /api/v1/admin/finance/wallet-activity": {"admin", func(r *http.Request, _ *identity.Principal) (any, error) {
			q := r.URL.Query()
			return walletActivity(r.Context(), s.client, activityFilter{User: q.Get("user_id"), Portal: q.Get("person_portal"), Kind: q.Get("kind"), After: q.Get("after")}, true)
		}},
		"GET /api/v1/admin/finance/deposits": {"admin", func(r *http.Request, p *identity.Principal) (any, error) {
			q := r.URL.Query()
			return s.Deposits(r.Context(), p, q.Get("user_id"), q.Get("state"), q.Get("after"), q.Get("topup"))
		}},
		"POST /api/v1/admin/finance/deposits/{topup}/payments/{record}/credit": {"admin", func(r *http.Request, p *identity.Principal) (any, error) {
			var input TopupCreditInput
			if err := read(r, &input); err != nil {
				return nil, err
			}
			return s.CreditTopupPayment(r.Context(), p, r.PathValue("topup"), r.PathValue("record"), input)
		}},
		"POST /api/v1/admin/finance/wallets/{user}/refunds/{record}/take-back": {"admin", func(r *http.Request, p *identity.Principal) (any, error) {
			var input TakeBackInput
			if err := read(r, &input); err != nil {
				return nil, err
			}
			return s.TakeBackRefund(r.Context(), p, r.PathValue("user"), r.PathValue("record"), input)
		}},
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
			rows, e := walletRows(r.Context(), s.client, "SELECT t.id,t.user_id,t.request_key,t.amount_minor,IF(t.state IN ('uncertain','terms_review'),t.state,'review'),t.created_at FROM wallet_topups t WHERE t.state IN ('uncertain','review','terms_review') OR "+walletledger.TopupMoneyWaiting+" ORDER BY t.created_at ASC,t.id LIMIT 100", nil, func(row scanner) (exception, error) {
				var x exception
				err := row.Scan(&x.ID, &x.UserID, &x.RequestKey, &x.Amount, &x.State, &x.CreatedAt)
				return x, err
			})
			return map[string]any{"topups": rows}, e
		}},
		"POST /api/v1/admin/finance/wallet-settings": {"owner", walletWrite(s.SaveWalletSettings)},
		"GET /api/v1/admin/finance/withdrawals": {"admin", func(r *http.Request, p *identity.Principal) (any, error) {
			q := r.URL.Query()
			filter := withdrawalFilter{Portal: q.Get("person_portal"), User: q.Get("user_id"), State: q.Get("state"), Selected: q.Get("withdrawal")}
			switch q.Get("assigned") {
			case "":
			case "me":
				filter.Assigned = p.User.ID
			default:
				return nil, ErrInvalid
			}
			out, err := s.withdrawalQueueFiltered(r.Context(), q.Get("after"), filter)
			forClaimer(out.Withdrawals, p.User.ID)
			return out, err
		}},
		"POST /api/v1/admin/finance/withdrawals/{id}/claim": {"admin", func(r *http.Request, p *identity.Principal) (any, error) {
			if err := read(r, &struct{}{}); err != nil {
				return nil, err
			}
			return claimerView(p)(s.DecideWithdrawal(r.Context(), p, r.PathValue("id"), WalletDecision{}, true))
		}},
		"POST /api/v1/admin/finance/withdrawals/{id}/takeover": {"owner", func(r *http.Request, p *identity.Principal) (any, error) {
			var input WalletTakeover
			if err := read(r, &input); err != nil {
				return nil, err
			}
			return claimerView(p)(s.TakeOverWithdrawal(r.Context(), p, r.PathValue("id"), input))
		}},
		"POST /api/v1/admin/finance/withdrawals/{id}/decision": {"admin", func(r *http.Request, p *identity.Principal) (any, error) {
			var input WalletDecision
			if err := read(r, &input); err != nil {
				return nil, err
			}
			return claimerView(p)(s.DecideWithdrawal(r.Context(), p, r.PathValue("id"), input, false))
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
