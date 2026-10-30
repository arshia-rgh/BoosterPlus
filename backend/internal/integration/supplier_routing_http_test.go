//go:build integration

package integration

import (
	"encoding/json"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/santhosh-tekuri/jsonschema/v6"

	"github.com/arshia-rgh/BoosterPlus/backend/api"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/httpapi"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func TestSupplierRoutingPrivateHTTPBoundaryAndAdoption(t *testing.T) {
	var token, customerToken string
	f := nexusCheckoutFixtureConnection(t, false, func(f *paymentFixture) {
		_, pending := f.base.auth.staffLogin(t, "routing-http@example.test", identity.RoleAdmin)
		_, _, token, _ = f.base.auth.enrollToken(t, pending)
		customerToken, _ = f.base.auth.login(t, "routing-http-customer@example.test")
	}, nil, suppliers.NexusProduction)
	base := f.payment.base
	handler := httpapi.New(base.auth.db.PingContext, slog.New(slog.DiscardHandler), false, base.auth.service.Register, f.shop.Register)
	cookie := &http.Cookie{Name: "bp-admin-session", Value: token, Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode}
	bootstrap := httptest.NewRecorder()
	req := httptest.NewRequestWithContext(t.Context(), http.MethodGet, "/api/v1/auth/portals/admin/session", nil)
	req.AddCookie(cookie)
	handler.ServeHTTP(bootstrap, req)
	var session struct {
		CSRF string `json:"csrf_token"`
	}
	if e := json.Unmarshal(bootstrap.Body.Bytes(), &session); e != nil || session.CSRF == "" {
		t.Fatal("staff bootstrap", e)
	}
	response := bootstrap.Result()
	cookies := response.Cookies()
	if e := response.Body.Close(); e != nil {
		t.Fatal(e)
	}
	call := func(method, path, body, csrf string) *httptest.ResponseRecorder {
		r := httptest.NewRequestWithContext(t.Context(), method, path, strings.NewReader(body))
		r.AddCookie(cookie)
		for _, c := range cookies {
			r.AddCookie(c)
		}
		r.Header.Set("Origin", "http://localhost")
		r.Header.Set("Content-Type", "application/json")
		r.Header.Set("X-Csrf-Token", csrf)
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, r)
		return w
	}
	path := "/api/v1/admin/shop/products/" + f.product.ID + "/routing"
	var contract any
	if e := json.Unmarshal(api.Contract, &contract); e != nil {
		t.Fatal(e)
	}
	compiler := jsonschema.NewCompiler()
	if e := compiler.AddResource("routing-contract.json", contract); e != nil {
		t.Fatal(e)
	}
	check := func(w *httptest.ResponseRecorder, name string) {
		t.Helper()
		if w.Code != http.StatusOK || w.Header().Get("Cache-Control") != "no-store" {
			t.Fatal("private response", w.Code)
		}
		schema, e := compiler.Compile("routing-contract.json#/components/schemas/" + name)
		if e != nil {
			t.Fatal(e)
		}
		var data any
		if e = json.Unmarshal(w.Body.Bytes(), &data); e != nil {
			t.Fatal(e)
		}
		if e = schema.Validate(data); e != nil {
			t.Fatal(name, e)
		}
		for _, sensitive := range []string{`"merchant_id"`, `"source"`, `"api_key"`, `"native"`} {
			if strings.Contains(w.Body.String(), sensitive) {
				t.Fatal("private projection included raw binding evidence", sensitive)
			}
		}
	}
	initial := call(http.MethodGet, path, "", "")
	check(initial, "RoutingCatalogView")
	var view shop.RoutingCatalogView
	if e := json.Unmarshal(initial.Body.Bytes(), &view); e != nil || view.Saved || len(view.Sources) != 1 || view.Version != f.product.Version {
		t.Fatal("initial canonical setup", e)
	}
	check(call(http.MethodGet, path+"/source?connection=nexus-production&product="+f.preparation.ProductID+"&offer="+f.preparation.OfferID, "", ""), "RoutingSourceView")
	r := httptest.NewRequestWithContext(t.Context(), http.MethodGet, path, nil)
	r.AddCookie(&http.Cookie{Name: "bp-admin-session", Value: customerToken, Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode})
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, r)
	if w.Code != http.StatusUnauthorized && w.Code != http.StatusForbidden {
		t.Fatal("customer saw staff sourcing", w.Code)
	}
	input := routingAdoptInput(t, f)
	input.Sources = append(input.Sources, routingFazerSource(t, base))
	fazer := input.Sources[1]
	proposal := call(http.MethodGet, path+"/source?connection=fazercards-production&product="+fazer.ProductID+"&offer="+fazer.OfferID, "", "")
	check(proposal, "RoutingSourceView")
	var source shop.RoutingSourceView
	if e := json.Unmarshal(proposal.Body.Bytes(), &source); e != nil || source.Blocked || len(source.Reference.ReviewedFields) != 1 || !source.Reference.ReviewedFields[0].Required {
		t.Fatal("missing required metadata had no conservative review path", e)
	}
	source.Reference.Inputs = fazer.Inputs
	input.Sources[1] = source.Reference
	body := routingPrepareJSON(t, input)
	if result := call(http.MethodPost, path, body, ""); result.Code != http.StatusForbidden {
		t.Fatal("CSRF missing", result.Code)
	}
	for _, invalid := range []string{body + body, `{"version":1,"merchant_id":"forged"}`, strings.Repeat("x", (128<<10)+1)} {
		if result := call(http.MethodPost, path, invalid, session.CSRF); result.Code != http.StatusUnprocessableEntity {
			t.Fatal("invalid body", result.Code)
		}
	}
	// One product sells one supplier offer: the two-offer review is refused
	// with a field issue and nothing is linked or advanced.
	refused := call(http.MethodPost, path, body, session.CSRF)
	var problem struct {
		Code   string       `json:"code"`
		Issues []shop.Issue `json:"issues"`
	}
	if e := json.Unmarshal(refused.Body.Bytes(), &problem); e != nil || refused.Code != http.StatusUnprocessableEntity || problem.Code != "shop_invalid" || !slices.ContainsFunc(problem.Issues, func(issue shop.Issue) bool { return issue.Path == "routing.sources" }) {
		t.Fatal("second supplier offer accepted", refused.Code, e)
	}
	if count, e := base.auth.client.SupplierOfferRevision.Query().Count(t.Context()); e != nil || count != 0 {
		t.Fatal("refused review left revisions", e)
	}
	if row, e := base.auth.client.ShopProduct.Get(t.Context(), f.product.ID); e != nil || row.Version != f.product.Version {
		t.Fatal("refused review advanced the product", e)
	}
	input.Sources = input.Sources[:1]
	body = routingPrepareJSON(t, input)
	saved := call(http.MethodPost, path, body, session.CSRF)
	check(saved, "RoutingCatalogView")
	if e := json.Unmarshal(saved.Body.Bytes(), &view); e != nil || !view.Saved || len(view.Sources) != 1 || view.CatalogQuantity != "1" {
		t.Fatal("saved projection", e)
	}
	if result := call(http.MethodPost, path, body, session.CSRF); result.Code != http.StatusConflict {
		t.Fatal("stale save", result.Code)
	}
	current, e := base.auth.client.ShopProduct.Get(t.Context(), f.product.ID)
	if e != nil || current.CurrentRelease != f.product.CurrentRelease || current.SourcingMode != "legacy" {
		t.Fatal("private save changed public source", e)
	}
	adopt := call(http.MethodPost, path+"/adopt", routingPrepareJSON(t, shop.RoutingAdoption{Version: view.Version, BindingID: f.product.ID}), session.CSRF)
	check(adopt, "ShopProductDraft")
	var draft shop.Draft
	if e = json.Unmarshal(adopt.Body.Bytes(), &draft); e != nil || draft.CurrentRelease != f.product.CurrentRelease {
		t.Fatal("private adoption changed publication", e)
	}
	if result := call(http.MethodPost, "/api/v1/admin/shop/products/"+f.product.ID+"/publish", routingPrepareJSON(t, map[string]int{"version": draft.Version}), session.CSRF); result.Code != http.StatusUnprocessableEntity {
		t.Fatal("shared draft escaped publication guard", result.Code)
	}
	base.auth.clock.Add(int64(20 * time.Minute / time.Second))
	if result := call(http.MethodPost, path+"/adopt", routingPrepareJSON(t, shop.RoutingAdoption{Version: draft.Version, BindingID: f.product.ID}), session.CSRF); result.Code != http.StatusForbidden {
		t.Fatal("adoption without recent verification", result.Code)
	}
	if f.provider.calls.Load() != 0 {
		t.Fatal("staff review made a purchase")
	}
}

func TestSupplierRoutingCatalogRetainsMissingSourceAsReviewHold(t *testing.T) {
	f := nexusCheckoutFixtureConnection(t, false, nil, nil, suppliers.NexusProduction)
	base := f.payment.base
	view, _ := saveRoutingAdoption(t, f, routingAdoptInput(t, f))
	if _, e := base.auth.client.SupplierConnection.UpdateOneID(string(suppliers.NexusProduction)).SetCurrentImport("").Save(t.Context()); e != nil {
		t.Fatal(e)
	}
	catalog, e := f.shop.RoutingCatalog(t.Context(), base.admin, f.product.ID)
	if e != nil || len(catalog.Sources) != 1 || !catalog.Sources[0].Blocked || !catalog.Sources[0].Changed || catalog.Version != view.Version {
		t.Fatal("missing source was silently omitted or approved", e)
	}
	if _, e = f.shop.RoutingSource(t.Context(), base.buyer, f.product.ID, shop.RoutingSourceReview{Connection: suppliers.NexusProduction, ProductID: f.preparation.ProductID, OfferID: f.preparation.OfferID}); e == nil {
		t.Fatal("customer read private source")
	}
}
