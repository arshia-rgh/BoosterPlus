//go:build integration

package integration

import (
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/couponclaim"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/database"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

func couponPolicy() catalog.CouponDefinition {
	now := time.Now()
	return catalog.CouponDefinition{Code: "SAVE50", Name: "Synthetic test discount", Enabled: true, Kind: "percentage", Value: "50", Currency: "USD", StartsAt: now.Add(-time.Hour), EndsAt: now.Add(time.Hour), MinimumSubtotal: "0", GlobalLimit: 3, CustomerLimit: 1, Categories: []string{"boosting"}}
}

// pricedAboveMinimum gives the boost an exact 1000.5 subtotal, so a 50% coupon
// lands above the USD 1.00 minimum and shows whether rounding comes after it.
func pricedAboveMinimum(c catalog.Configuration) catalog.Configuration {
	pricing := *c.Services[0].Pricing
	pricing.BaseMinor = "1000.5"
	pricing.Cases = []catalog.PriceCase{{Key: "solo", Answers: catalog.Answers{"mode": json.RawMessage(`"solo"`)}, Outcome: "estimated", AmountMinor: "1001"}}
	c.Services = slices.Clone(c.Services)
	c.Services[0].Pricing = &pricing
	return c
}
func couponGame(t *testing.T, store *catalog.Store, p *identity.Principal) catalog.Draft {
	t.Helper()
	c := catalogConfig()
	c.Services[0].Evaluator = "pricing-v1"
	c.Services[0].Pricing = &catalog.PricePlan{Currency: "USD", BaseMinor: "100.5", MinimumMinor: "1", MaximumMinor: "99999", Cases: []catalog.PriceCase{{Key: "solo", Answers: catalog.Answers{"mode": json.RawMessage(`"solo"`)}, Outcome: "estimated", AmountMinor: "101"}}}
	d, err := store.Create(t.Context(), p, "coupon-game", c)
	if err != nil {
		t.Fatal(err)
	}
	d, err = store.Mutate(t.Context(), p, d.ID, "publish", catalog.Change{Revision: d.Revision})
	if err != nil {
		t.Fatal(err)
	}
	return d
}
func TestCouponPoliciesClaimsAndAtomicity(t *testing.T) {
	f := authDB(t, nil)
	ctx := t.Context()
	p := catalogAdmin(t, f)
	store := catalog.New(f.client, f.service)
	_, buyer := f.login(t, "couponbuyer@example.test")
	for _, principal := range []*identity.Principal{nil, buyer} {
		if _, err := store.SaveCoupon(ctx, principal, "", 0, couponPolicy()); err == nil {
			t.Fatal("nonstaff created coupon")
		}
		if _, err := store.ListCoupons(ctx, principal, ""); err == nil {
			t.Fatal("coupon listing exposed")
		}
	}
	d := couponGame(t, store, p)
	d, err := store.Mutate(ctx, p, d.ID, "save", catalog.Change{Revision: d.Revision, Configuration: pricedAboveMinimum(d.Configuration)})
	if err != nil {
		t.Fatal(err)
	}
	if d, err = store.Mutate(ctx, p, d.ID, "publish", catalog.Change{Revision: d.Revision}); err != nil {
		t.Fatal(err)
	}
	policy := couponPolicy()
	view, err := store.SaveCoupon(ctx, p, "", 0, policy)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = store.SaveCoupon(ctx, p, "", 0, policy); !errors.Is(err, catalog.ErrConflict) {
		t.Fatal("code reused", err)
	}
	input := catalog.CouponCheck{ReleaseID: d.CurrentRelease, Service: "boost", Code: " save50 ", Answers: catalog.Answers{"mode": json.RawMessage(`"solo"`)}}
	result, err := store.CheckCoupon(ctx, buyer, d.Slug, input)
	// 50% of the exact 1000.5 is 500.25, rounded to 500; the shown 1001 saves 501.
	if err != nil || result.AmountMinor != "500" || result.Discount == nil || result.Discount.AmountMinor != "501" {
		t.Fatal("discount rounded before calculation", result, err)
	}
	if count, countErr := f.client.CouponClaim.Query().Count(ctx); countErr != nil || count != 0 {
		t.Fatal("preview reserved usage", count, countErr)
	}
	// Exact package pricing is derived from the release, not the custom estimate.
	packageInput := input
	packageInput.Package = "pack"
	packageInput.Variant = "basic"
	result, err = store.CheckCoupon(ctx, buyer, d.Slug, packageInput)
	if err != nil || result.AmountMinor != "617" || result.Evaluator != "fixed-package-v1" {
		t.Fatal(result, err)
	}
	claims := []struct {
		user  string
		state couponclaim.State
	}{{buyer.User.ID, couponclaim.StateHeld}, {uuid.NewString(), couponclaim.StateRedeemed}, {uuid.NewString(), couponclaim.StateReleased}}
	for _, claim := range claims {
		if _, err = f.client.CouponClaim.Create().SetCouponID(view.ID).SetCouponVersion(view.Version).SetUserID(claim.user).SetContractID(uuid.NewString()).SetState(claim.state).Save(ctx); err != nil {
			t.Fatal(err)
		}
	}

	claim, err := f.client.CouponClaim.Query().Where(couponclaim.UserIDEQ(buyer.User.ID)).Only(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.client.CouponClaim.Create().SetCouponID(view.ID).SetCouponVersion(view.Version).SetUserID(buyer.User.ID).SetContractID(claim.ContractID).SetState(couponclaim.StateHeld).Save(ctx); !ent.IsConstraintError(err) {
		t.Fatal("duplicate contract claim accepted", err)
	}
	if _, err = store.CheckCoupon(ctx, buyer, d.Slug, input); err == nil {
		t.Fatal("personal held use ignored")
	}
	if _, err = store.CheckCoupon(ctx, nil, d.Slug, input); err != nil {
		t.Fatal("anonymous check incorrectly applies another customer's personal limit", err)
	}
	var winners atomic.Int64
	var wg sync.WaitGroup
	policy.Value = "25"
	for range 5 {
		wg.Go(func() {
			_, saveErr := store.SaveCoupon(ctx, p, view.ID, view.Version, policy)
			if saveErr == nil {
				winners.Add(1)
			} else if !errors.Is(saveErr, catalog.ErrConflict) {
				t.Error(saveErr)
			}
		})
	}
	wg.Wait()
	if winners.Load() != 1 {
		t.Fatal("concurrent policy winners", winners.Load())
	}
	history, err := store.CouponHistory(ctx, p, view.ID, 0)
	if err != nil || len(history) != 2 || history[0].Definition.Value != "25" || history[1].Definition.Value != "50" {
		t.Fatal(history, err)
	}
	if _, err = store.CheckCoupon(ctx, buyer, d.Slug, input); err == nil {
		t.Fatal("editing policy reset lifetime personal use")
	}
	policy.GlobalLimit = 2
	view, err = store.SaveCoupon(ctx, p, view.ID, 2, policy)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = store.CheckCoupon(ctx, nil, d.Slug, input); err == nil {
		t.Fatal("held and redeemed global uses not counted")
	}
	policy.Code = "RENAMED"
	if _, err = store.SaveCoupon(ctx, p, view.ID, view.Version, policy); !errors.Is(err, catalog.ErrConflict) {
		t.Fatal("stable code renamed", err)
	}
	policy.Code = "SAVE50"
	if err = database.Ready(ctx, f.db); err != nil {
		t.Fatal(err)
	}
	// Failed auditing must roll back both the current policy and revision history.
	if _, err = f.db.ExecContext(ctx, "DROP TABLE auth_audits"); err != nil {
		t.Fatal(err)
	}
	policy.Value = "10"
	if _, err = store.SaveCoupon(ctx, p, view.ID, view.Version, policy); err == nil {
		t.Fatal("unaudited policy committed")
	}
	history, err = store.CouponHistory(ctx, p, view.ID, 0)
	if err != nil || len(history) != 3 || history[0].Definition.Value != "25" {
		t.Fatal("partial update", history, err)
	}
}
func TestCouponHTTPAndAbuseLimits(t *testing.T) {
	f := authDB(t, nil)
	ctx := t.Context()
	p := catalogAdmin(t, f)
	store := catalog.New(f.client, f.service)
	d := couponGame(t, store, p)
	if _, err := store.SaveCoupon(ctx, p, "", 0, couponPolicy()); err != nil {
		t.Fatal(err)
	}
	mux := http.NewServeMux()
	f.service.Register(mux)
	store.Register(mux)
	bootstrap := httptest.NewRecorder()
	mux.ServeHTTP(bootstrap, httptest.NewRequestWithContext(ctx, http.MethodGet, "/api/v1/auth/session", nil))
	var session struct {
		CSRF string `json:"csrf_token"`
	}
	if err := json.Unmarshal(bootstrap.Body.Bytes(), &session); err != nil {
		t.Fatal(err)
	}
	response := bootstrap.Result()
	cookies := response.Cookies()
	if err := response.Body.Close(); err != nil {
		t.Fatal(err)
	}
	call := func(path, body, origin string) *httptest.ResponseRecorder {
		req := httptest.NewRequestWithContext(ctx, http.MethodPost, path, strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Origin", origin)
		req.Header.Set("X-Csrf-Token", session.CSRF)
		req.Header.Set("X-Forwarded-For", uuid.NewString())
		for _, cookie := range cookies {
			req.AddCookie(cookie)
		}
		res := httptest.NewRecorder()
		mux.ServeHTTP(res, req)
		return res
	}
	body := `{"release_id":"` + d.CurrentRelease + `","service":"boost","package":"","variant":"","code":"SAVE50","answers":{"mode":"solo"}}`
	endpoint := "/api/v1/catalog/games/coupon-game/discount"
	if res := call(endpoint, body, "https://evil.test"); res.Code != 403 {
		t.Fatal("CSRF accepted", res.Code)
	}
	if res := call("/api/v1/admin/catalog/coupons", `{}`, "http://localhost"); res.Code != 403 {
		t.Fatal("anonymous administration", res.Code)
	}
	// The shared 100.5 subtotal at 50% stops at the USD 1.00 minimum.
	if res := call(endpoint, body, "http://localhost"); res.Code != 200 || !strings.Contains(res.Body.String(), `"amount_minor":"100"`) {
		t.Fatal(res.Code, res.Body.String())
	}
	for _, bad := range []string{strings.Replace(body, d.CurrentRelease, "stale", 1), strings.Replace(body, `"code"`, `"amount_minor"`, 1), strings.Replace(body, `"SAVE50"`, `"UNKNOWN"`, 1), strings.Repeat("x", 262145)} {
		res := call(endpoint, bad, "http://localhost")
		if res.Code != 409 && res.Code != 422 {
			t.Fatal("invalid check accepted", res.Code)
		}
	}
	for range 25 {
		if res := call(endpoint, body, "http://localhost"); res.Code != 200 {
			t.Fatal("limit fired early", res.Code)
		}
	}
	if res := call(endpoint, body, "http://localhost"); res.Code != 429 {
		t.Fatal("forged forwarding bypassed shared limit", res.Code)
	}
	f.clock.Add(601)
	if _, err := store.SaveCoupon(ctx, p, "", 0, catalog.CouponDefinition{Code: "OTHER"}); err == nil {
		t.Fatal("invalid policy accepted")
	}
	policy := couponPolicy()
	policy.Code = "OTHER"
	if _, err := store.SaveCoupon(ctx, p, "", 0, policy); !errors.Is(err, identity.ErrRecent) {
		t.Fatal("old staff factors changed financial policy", err)
	}
}

// storedCoupon writes a coupon as an earlier release could, bypassing today's save limits.
func storedCoupon(t *testing.T, client *ent.Client, c catalog.CouponDefinition) *ent.Coupon {
	t.Helper()
	raw, err := json.Marshal(c)
	if err != nil {
		t.Fatal(err)
	}
	var data map[string]any
	if err = json.Unmarshal(raw, &data); err != nil {
		t.Fatal(err)
	}
	row, err := client.Coupon.Create().SetCode(c.Code).SetDefinition(data).Save(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	return row
}

func TestCouponRoleLimitsAndStoredCoupons(t *testing.T) {
	f := authDB(t, nil)
	ctx := t.Context()
	admin := catalogAdmin(t, f)
	store := catalog.New(f.client, f.service)
	d := couponGame(t, store, admin)
	refused := func(p *identity.Principal, id string, version int, c catalog.CouponDefinition, message string) {
		t.Helper()
		_, err := store.SaveCoupon(ctx, p, id, version, c)
		var invalid *catalog.Invalid
		if !errors.As(err, &invalid) || len(invalid.Issues) != 1 || invalid.Issues[0].Path != "value" || invalid.Issues[0].Message != message {
			t.Fatal("coupon above the role limit saved", c.Code, err)
		}
	}
	policy := func(code, kind, value, minimum string) catalog.CouponDefinition {
		c := couponPolicy()
		c.Code, c.Kind, c.Value, c.MinimumSubtotal, c.GlobalLimit, c.CustomerLimit = code, kind, value, minimum, 0, 0
		return c
	}
	// Administrators: at most 50%, including fixed amounts against the minimum subtotal.
	refused(admin, "", 0, policy("ADMIN100", "percentage", "100", "0"), "Discounts above 50% need the owner. Enter 50 or less.")
	refused(admin, "", 0, policy("ADMIN51", "percentage", "50.5", "0"), "Discounts above 50% need the owner. Enter 50 or less.")
	refused(admin, "", 0, policy("ADMINFIXED", "fixed", "501", "1000"), "A fixed coupon can be at most 50% of the minimum subtotal. Raise the minimum subtotal or lower the amount.")
	refused(admin, "", 0, policy("ADMINOPEN", "fixed", "100", "0"), "A fixed coupon can be at most 50% of the minimum subtotal. Raise the minimum subtotal or lower the amount.")
	if _, err := store.SaveCoupon(ctx, admin, "", 0, policy("ADMINHALF", "fixed", "500", "1000")); err != nil {
		t.Fatal(err)
	}
	if n, err := f.client.Coupon.Query().Count(ctx); err != nil || n != 1 {
		t.Fatal("refused coupons must not be stored", n, err)
	}
	// Staff can always save a coupon switched off, even above the limits.
	off := policy("OFF100", "percentage", "100", "0")
	off.Enabled = false
	offView, err := store.SaveCoupon(ctx, admin, "", 0, off)
	if err != nil {
		t.Fatal(err)
	}
	off.Enabled = true
	refused(admin, offView.ID, offView.Version, off, "Discounts above 50% need the owner. Enter 50 or less.")

	// The owner: at most 90%.
	if _, err = f.client.User.UpdateOneID(admin.User.ID).SetRole(identity.RoleOwner).Save(ctx); err != nil {
		t.Fatal(err)
	}
	owner := f.principalFromSession(t, admin)
	refused(owner, "", 0, policy("OWNER91", "percentage", "90.01", "0"), "Discounts above 90% are not allowed. Enter 90 or less.")
	refused(owner, "", 0, policy("OWNERFIXED", "fixed", "901", "1000"), "A fixed coupon can be at most 90% of the minimum subtotal. Raise the minimum subtotal or lower the amount.")
	refused(owner, offView.ID, offView.Version, off, "Discounts above 90% are not allowed. Enter 90 or less.")
	ownerView, err := store.SaveCoupon(ctx, owner, "", 0, policy("OWNER90", "percentage", "90", "0"))
	if err != nil {
		t.Fatal(err)
	}
	// An administrator cannot edit the owner's coupon while it stays above 50%.
	if _, err = f.client.User.UpdateOneID(admin.User.ID).SetRole(identity.RoleAdmin).Save(ctx); err != nil {
		t.Fatal(err)
	}
	admin = f.principalFromSession(t, admin)
	edited := ownerView.Definition
	edited.Name = "Renamed by an administrator"
	refused(admin, ownerView.ID, ownerView.Version, edited, "Discounts above 50% need the owner. Enter 50 or less.")

	// Coupons stored before these limits are not changed, but redemption keeps
	// the automatic-discount bounds: at most 90% off and never below USD 1.00.
	stored := policy("STORED100", "percentage", "100", "0")
	storedRow := storedCoupon(t, f.client, stored)
	storedFixed := storedCoupon(t, f.client, policy("STOREDFIXED", "fixed", "999999", "0"))
	check := catalog.CouponCheck{ReleaseID: d.CurrentRelease, Service: "boost", Package: "pack", Variant: "basic", Answers: catalog.Answers{"mode": json.RawMessage(`"solo"`)}}
	for _, code := range []string{"STORED100", "STOREDFIXED", "OWNER90"} {
		check.Code = code
		result, checkErr := store.CheckCoupon(ctx, nil, d.Slug, check)
		if checkErr != nil || result.AmountMinor != "123" {
			t.Fatal("redemption went past the 90% bound", code, result.AmountMinor, checkErr)
		}
	}
	check.Package, check.Variant, check.Code = "", "", "STORED100"
	if result, checkErr := store.CheckCoupon(ctx, nil, d.Slug, check); checkErr != nil || result.AmountMinor != "100" {
		t.Fatal("redemption went below the USD 1.00 minimum", result.AmountMinor, checkErr)
	}
	if row, getErr := f.client.Coupon.Get(ctx, storedRow.ID); getErr != nil || row.Version != 1 || row.Definition["value"] != "100" {
		t.Fatal("stored coupon changed", row, getErr)
	}

	// The owner's report lists every coupon above the administrator limit, and
	// an unreadable stored definition without hiding the others.
	if _, err = f.client.Coupon.Create().SetCode("BROKEN").SetDefinition(map[string]any{"name": 1}).Save(ctx); err != nil {
		t.Fatal(err)
	}
	report, err := catalog.CouponsAboveLimits(ctx, f.client)
	if err != nil {
		t.Fatal(err)
	}
	got := map[string]string{}
	for _, entry := range report {
		got[entry.Code] = entry.Needs
		if entry.Code == "OFF100" && entry.Enabled {
			t.Fatal("report changed the enabled state", entry)
		}
	}
	want := map[string]string{"BROKEN": "unreadable", "OFF100": "not_allowed", "OWNER90": "owner", "STORED100": "not_allowed", "STOREDFIXED": "not_allowed"}
	if len(got) != len(want) {
		t.Fatal(report)
	}
	for code, needs := range want {
		if got[code] != needs {
			t.Fatal(code, report)
		}
	}
	if storedFixed.Code != "STOREDFIXED" {
		t.Fatal(storedFixed)
	}
}
