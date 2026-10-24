package discountmanager

import (
	"errors"
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

func staff(role string, verified bool) *identity.Principal {
	var mfa *time.Time
	if verified {
		at := time.Date(2026, 10, 24, 12, 0, 0, 0, time.UTC)
		mfa = &at
	}
	return &identity.Principal{User: &ent.User{Role: role, Portal: string(identity.PortalAdmin), MfaEnabled: true},
		Session: &ent.AuthSession{Portal: string(identity.PortalAdmin), MfaVerifiedAt: mfa}}
}

func TestMaximumGivesOnlyTheOwnerUpToNinety(t *testing.T) {
	for _, tc := range []struct {
		name string
		p    *identity.Principal
		want int
	}{
		{"owner", staff(identity.RoleOwner, true), discounts.OwnerMaximum},
		{"administrator", staff(identity.RoleAdmin, true), discounts.AdminMaximum},
		{"owner before completing sign-in", staff(identity.RoleOwner, false), discounts.AdminMaximum},
		{"no principal", nil, discounts.AdminMaximum},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if got := maximum(tc.p); got != tc.want {
				t.Fatalf("maximum %d want %d", got, tc.want)
			}
		})
	}
}

func TestCreateValidatesBeforeAnyWrite(t *testing.T) {
	s := &Store{}
	start := time.Date(2026, 10, 24, 0, 0, 0, 0, time.UTC)
	valid := discounts.Definition{Name: "Weekend", Percent: 10, Scope: discounts.ScopeAll, StartsAt: start}
	key := "00000000-0000-4000-8000-0000000000c1"
	percent := func(p *identity.Principal, value int) error {
		d := valid
		d.Percent = value
		_, err := s.Create(t.Context(), p, CreateInput{RequestKey: key, Definition: d})
		return err
	}
	var invalid *discounts.Invalid
	if err := percent(staff(identity.RoleAdmin, true), 51); !errors.As(err, &invalid) || invalid.Issues[0].Path != "percent" {
		t.Fatal("administrator above 50% accepted:", err)
	}
	if err := percent(staff(identity.RoleOwner, true), 91); !errors.As(err, &invalid) || invalid.Issues[0].Path != "percent" {
		t.Fatal("owner above 90% accepted:", err)
	}
	if err := percent(staff(identity.RoleOwner, true), 0); !errors.As(err, &invalid) {
		t.Fatal("zero percent accepted:", err)
	}
	if _, err := s.Create(t.Context(), staff(identity.RoleAdmin, true), CreateInput{RequestKey: "not-a-key", Definition: valid}); !errors.Is(err, discounts.ErrInvalid) {
		t.Fatal("malformed request key accepted:", err)
	}
	empty := valid
	empty.Scope, empty.Items = discounts.ScopeItems, nil
	if _, err := s.Create(t.Context(), staff(identity.RoleOwner, true), CreateInput{RequestKey: key, Definition: empty}); !errors.As(err, &invalid) || invalid.Issues[0].Path != "items" {
		t.Fatal("item rule without items accepted:", err)
	}
	if _, err := s.Save(t.Context(), staff(identity.RoleOwner, true), "not-an-id", SaveInput{Version: 1, Definition: valid}); !errors.Is(err, discounts.ErrInvalid) {
		t.Fatal("malformed rule id accepted:", err)
	}
}

func TestScopeHelpers(t *testing.T) {
	game := "00000000-0000-4000-8000-0000000000d1"
	account := discounts.Target{Kind: discounts.KindAccount, ID: "00000000-0000-4000-8000-0000000000d2"}
	shopItem := discounts.ShopTarget("00000000-0000-4000-8000-0000000000d3")
	for _, tc := range []struct {
		name string
		d    discounts.Definition
		want bool
	}{
		{"everything", discounts.Definition{Scope: discounts.ScopeAll}, true},
		{"accounts category", discounts.Definition{Scope: discounts.ScopeCategory, Category: discounts.CategoryAccounts}, true},
		{"shop category", discounts.Definition{Scope: discounts.ScopeCategory, Category: discounts.CategoryShop}, false},
		{"account items", discounts.Definition{Scope: discounts.ScopeItems, Items: []discounts.Target{account}}, true},
		{"shop items", discounts.Definition{Scope: discounts.ScopeItems, Items: []discounts.Target{shopItem}}, false},
	} {
		if got := reachesAccounts(tc.d); got != tc.want {
			t.Fatalf("%s: reachesAccounts %v", tc.name, got)
		}
	}
	categories, games := scopeFilter(discounts.Definition{Scope: discounts.ScopeItems, Items: []discounts.Target{shopItem}, Games: []string{game}})
	if !categories[discounts.CategoryShop] || len(categories) != 1 || !games[game] {
		t.Fatal(categories, games)
	}
	excluded := discounts.Definition{Name: "x", Percent: 10, Scope: discounts.ScopeAll, Exclusions: []discounts.Target{shopItem}}
	if !covers(excluded, discounts.Line{Target: shopItem, Original: 1000}) {
		t.Fatal("an exclusion must still count as covered for the preview")
	}
	if !covers(excluded, discounts.Line{Target: account, Original: 1000, SellerOwned: true}) {
		t.Fatal("a seller listing is covered (and then reported excluded)")
	}
}
