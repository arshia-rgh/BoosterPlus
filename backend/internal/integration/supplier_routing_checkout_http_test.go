//go:build integration

package integration

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingplan"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/httpapi"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
)

func TestSupplierRoutingCheckoutHTTPPreservesAuthAndImmutableSelection(t *testing.T) {
	f := newRoutingPublicFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	token, customer := f.base.auth.login(t, "shared-checkout-http@example.test")
	handler := httpapi.New(f.base.auth.db.PingContext, slog.New(slog.DiscardHandler), false, f.base.auth.service.Register, f.store.Register)
	cookie := &http.Cookie{Name: "bp-customer-session", Value: token, Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode}
	bootstrap := httptest.NewRecorder()
	request := httptest.NewRequestWithContext(ctx, http.MethodGet, "/api/v1/auth/session", nil)
	request.AddCookie(cookie)
	handler.ServeHTTP(bootstrap, request)
	var session struct {
		CSRF string `json:"csrf_token"`
	}
	if err := json.Unmarshal(bootstrap.Body.Bytes(), &session); err != nil || session.CSRF == "" {
		t.Fatal("customer bootstrap", err)
	}
	response := bootstrap.Result()
	cookies := response.Cookies()
	if err := response.Body.Close(); err != nil {
		t.Fatal(err)
	}
	call := func(path, body, origin, csrf string) *httptest.ResponseRecorder {
		r := httptest.NewRequestWithContext(ctx, http.MethodPost, path, strings.NewReader(body))
		if cookie != nil {
			r.AddCookie(cookie)
		}
		for _, c := range cookies {
			r.AddCookie(c)
		}
		r.Header.Set("Origin", origin)
		r.Header.Set("Content-Type", "application/json")
		r.Header.Set("X-Csrf-Token", csrf)
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, r)
		return w
	}
	path := "/api/v1/games/" + f.base.game.Slug + "/shop/" + f.purchase.ShopProductID
	quoteInput := routingPrepareJSON(t, map[string]string{"release_id": f.quote.ReleaseID, "quantity": "1"})
	if w := call(path+"/quote", quoteInput, "https://evil.test", session.CSRF); w.Code != http.StatusForbidden {
		t.Fatal("foreign origin", w.Code)
	}
	if w := call(path+"/quote", quoteInput, "http://localhost", ""); w.Code != http.StatusForbidden {
		t.Fatal("missing CSRF", w.Code)
	}
	if w := call(path+"/quote", `{"shared":true}`, "http://localhost", session.CSRF); w.Code != http.StatusUnprocessableEntity {
		t.Fatal("client routing flag accepted", w.Code)
	}
	if _, err := client.ShopProduct.UpdateOneID(f.purchase.ShopProductID).SetSourcingMode("manual").Save(ctx); err != nil {
		t.Fatal(err)
	}
	w := call(path+"/quote", quoteInput, "http://localhost", session.CSRF)
	var quote shop.SupplierQuoteView
	if w.Code != http.StatusOK || w.Header().Get("Cache-Control") != "no-store" {
		t.Fatal("shared HTTP quote", w.Code, w.Body.String())
	}
	if err := json.Unmarshal(w.Body.Bytes(), &quote); err != nil || quote.AmountMinor != "1234" {
		t.Fatal("shared quote projection", err)
	}
	input := shop.SupplierAcceptance{RequestKey: uuid.NewString(), QuoteID: quote.ID, ExpectedAmount: quote.AmountMinor, TermsVersion: f.base.auth.cfg.TermsVersion, AcceptTerms: true, Recipient: map[string]string{"player": "synthetic-private-player"}}
	for _, id := range []string{quote.ID, uuid.NewString()} {
		foreign := input
		foreign.QuoteID = id
		if _, err := f.store.ReserveCheckout(ctx, f.base.other, f.base.game.Slug, f.purchase.ShopProductID, foreign); !errors.Is(err, shop.ErrConflict) {
			t.Fatal("foreign/missing quote classification leaked or reserved", err)
		}
	}
	// Both quote tables may not claim the same external ID, even with matching
	// customer/product ownership. Reject rather than choosing a preferred path.
	if _, err := client.SupplierQuote.Create().SetID(quote.ID).SetUserID(customer.User.ID).SetShopProductID(f.purchase.ShopProductID).SetReleaseID(quote.ReleaseID).SetData(&f.provider.quote).SetAmountMinor(quote.AmountMinor).SetExpiresAt(quote.ExpiresAt).SetCreatedAt(f.base.now()).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err := f.store.ReserveCheckout(ctx, customer, f.base.game.Slug, f.purchase.ShopProductID, input); !errors.Is(err, shop.ErrConflict) {
		t.Fatal("ambiguous quote tables accepted", err)
	}
	if err := client.SupplierQuote.DeleteOneID(quote.ID).Exec(ctx); err != nil {
		t.Fatal(err)
	}
	body := routingPrepareJSON(t, input)
	w = call(path+"/supplier-reserve", body, "http://localhost", session.CSRF)
	if w.Code != http.StatusOK || w.Header().Get("Cache-Control") != "no-store" {
		t.Fatal("shared HTTP reservation", w.Code, w.Body.String())
	}
	var reserved shop.DeliveryView
	if err := json.Unmarshal(w.Body.Bytes(), &reserved); err != nil || reserved.OrderID == "" {
		t.Fatal("shared reservation projection", err)
	}
	for _, private := range []string{"nexus", "fazer", "merchant_id", "native_player", "synthetic-private-player", "maximum_cost", "markup", f.definition.Candidates[0].LinkID} {
		if strings.Contains(w.Body.String(), private) {
			t.Fatal("shared checkout exposed internal provenance or input")
		}
	}
	repeated := call(path+"/supplier-reserve", body, "http://localhost", session.CSRF)
	var again shop.DeliveryView
	if repeated.Code != http.StatusOK || json.Unmarshal(repeated.Body.Bytes(), &again) != nil || again.OrderID != reserved.OrderID {
		t.Fatal("shared HTTP replay created a different obligation", repeated.Code)
	}
	plan, err := client.SupplierRoutingPlan.Query().Where(supplierroutingplan.OrderIDEQ(reserved.OrderID)).Only(ctx)
	if err != nil || plan.UserID != customer.User.ID || plan.SelectedPurchaseID != nil || plan.Selection != nil {
		t.Fatal("unpaid HTTP checkout selected a source", err)
	}
	if count, e := client.SupplierPurchase.Query().Count(ctx); e != nil || count != 0 {
		t.Fatal("HTTP reservation created native purchase", count, e)
	}
	reads := f.reader.reads.Load()
	binding := f.definition.Candidates[0].Mapping.Binding
	if _, err = client.SupplierBinding.Create().SetID(f.quote.ReleaseID).SetReleaseID(f.quote.ReleaseID).SetShopProductID(f.purchase.ShopProductID).SetData(&binding).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if rejected := call(path+"/quote", quoteInput, "http://localhost", session.CSRF); rejected.Code != http.StatusConflict || f.reader.reads.Load() != reads {
		t.Fatal("conflicting release reached supplier", rejected.Code)
	}
	cookie, cookies = nil, nil
	if rejected := call(path+"/supplier-reserve", body, "http://localhost", session.CSRF); rejected.Code != http.StatusForbidden && rejected.Code != http.StatusUnauthorized {
		t.Fatal("anonymous quote consumption", rejected.Code)
	}
	if f.provider.calls.Load() != 0 || f.fazer.calls.Load() != 0 {
		t.Fatal("HTTP checkout purchased before payment")
	}
}
