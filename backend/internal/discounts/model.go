// Package discounts owns automatic, code-less staff price reductions: their
// definition, exact arithmetic and live-rule resolution. Callers pass
// server-authoritative price facts; the browser never computes a price.
package discounts

import (
	"errors"
	"fmt"
	"regexp"
	"slices"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/google/uuid"
)

// ErrInvalid rejects malformed discount input.
var ErrInvalid = errors.New("discount input invalid")

// ErrConflict requires reloading a discount that changed or a stale preview.
var ErrConflict = errors.New("discount changed")

// Categories, scopes, statuses and target kinds are stable API values.
const (
	CategoryBoost    = "boost"
	CategoryShop     = "shop"
	CategoryAccounts = "accounts"

	ScopeAll      = "all"
	ScopeCategory = "category"
	ScopeItems    = "items"

	StatusDraft    = "draft"
	StatusActive   = "active"
	StatusPaused   = "paused"
	StatusEnded    = "ended"
	StatusArchived = "archived"

	PhaseScheduled = "scheduled"
	PhaseLive      = "live"
	PhaseExpired   = "expired"

	KindPackage      = "package"
	KindBoostService = "boost_service"
	KindShopProduct  = "shop_product"
	KindAccount      = "account_listing"

	// AdminMaximum is the highest percent administrators may set; the owner may set up to OwnerMaximum.
	AdminMaximum = 50
	// OwnerMaximum bounds every staff discount.
	OwnerMaximum = 90
	// SellerMaximum bounds a seller's own discount off their agreed price.
	SellerMaximum = 50
	// MinimumTotal is the boost/account customer minimum, in cents, after discounts.
	// Shop products only require a positive total covering applicable supplier costs.
	MinimumTotal = 100
	// MaxRules bounds non-archived rules so public resolution stays cheap.
	MaxRules = 200
	// MaxItems bounds one rule's specific targets.
	MaxItems = 50
	// MaxExclusions bounds the items a broad rule may exclude.
	MaxExclusions = 100
	// MaxGames bounds the optional game restriction.
	MaxGames = 40
)

// Floor reasons are staff-only: they explain why a discount was clamped.
const (
	FloorSupplierCost = "supplier_cost"
	FloorPurchaseCost = "purchase_cost"
	FloorMinimum      = "minimum_total"
)

var keyPattern = regexp.MustCompile(`^[a-z][a-z0-9_-]{0,47}$`)

// Target names one stable item identity, never a release, so republication
// and supplier repricing keep the discount.
type Target struct {
	Kind   string `json:"kind"`
	GameID string `json:"game_id,omitempty"`
	Key    string `json:"key,omitempty"`
	ID     string `json:"id,omitempty"`
}

// Ref is the stable display/lookup reference of a target.
func (t Target) Ref() string {
	switch t.Kind {
	case KindPackage, KindBoostService:
		return t.GameID + "/" + t.Key
	default:
		return t.ID
	}
}

// Category reports which category a target belongs to.
func (t Target) Category() string {
	switch t.Kind {
	case KindPackage, KindBoostService:
		return CategoryBoost
	case KindShopProduct:
		return CategoryShop
	case KindAccount:
		return CategoryAccounts
	}
	return ""
}

// Definition is a complete staff rule. Every save stores it as a revision.
type Definition struct {
	Name        string     `json:"name"`
	Percent     int        `json:"percent"`
	Scope       string     `json:"scope"`
	Category    string     `json:"category,omitempty"`
	Games       []string   `json:"games"`
	Items       []Target   `json:"items"`
	Exclusions  []Target   `json:"exclusions"`
	StartsAt    time.Time  `json:"starts_at"`
	EndsAt      *time.Time `json:"ends_at,omitempty"`
	ShowEndDate bool       `json:"show_end_date"`
}

// Issue mirrors the shared field issue shape.
type Issue struct {
	Path    string `json:"path"`
	Message string `json:"message"`
}

// Invalid carries field issues for a 422 response.
type Invalid struct{ Issues []Issue }

func (e *Invalid) Error() string { return "discount validation failed" }

func validID(v string) bool { id, e := uuid.Parse(v); return e == nil && id.String() == v }

func validTarget(t Target) bool {
	switch t.Kind {
	case KindPackage, KindBoostService:
		return validID(t.GameID) && keyPattern.MatchString(t.Key) && t.ID == ""
	case KindShopProduct, KindAccount:
		return validID(t.ID) && t.GameID == "" && t.Key == ""
	}
	return false
}

// Normalize trims text and canonicalizes times and list order for hashing.
func Normalize(d Definition) Definition {
	d.Name = strings.TrimSpace(d.Name)
	d.StartsAt = d.StartsAt.UTC().Truncate(time.Second)
	if d.EndsAt != nil {
		end := d.EndsAt.UTC().Truncate(time.Second)
		d.EndsAt = &end
	}
	if d.Games == nil {
		d.Games = []string{}
	}
	if d.Items == nil {
		d.Items = []Target{}
	}
	if d.Exclusions == nil {
		d.Exclusions = []Target{}
	}
	if d.Scope != ScopeCategory {
		d.Category = ""
	}
	if d.Scope == ScopeItems {
		d.Games, d.Exclusions = []string{}, []Target{}
	} else {
		d.Items = []Target{}
	}
	if d.EndsAt == nil {
		d.ShowEndDate = false
	}
	return d
}

// Validate checks a definition. maximum is 50 for administrators and 90 for the owner.
func Validate(d Definition, maximum int) []Issue {
	issues := []Issue{}
	add := func(path, message string) { issues = append(issues, Issue{path, message}) }
	if !utf8.ValidString(d.Name) || utf8.RuneCountInString(d.Name) < 1 || utf8.RuneCountInString(d.Name) > 100 || strings.ContainsFunc(d.Name, unicode.IsControl) {
		add("name", "Enter a name.")
	}
	switch {
	case d.Percent < 1 || d.Percent > OwnerMaximum:
		add("percent", "Enter a whole number from 1 to 90.")
	case d.Percent > maximum:
		add("percent", fmt.Sprintf("Discounts above %d%% need the owner. Enter %d or less.", maximum, maximum))
	}
	switch d.Scope {
	case ScopeAll:
	case ScopeCategory:
		if !slices.Contains([]string{CategoryBoost, CategoryShop, CategoryAccounts}, d.Category) {
			add("category", "Choose a category.")
		}
	case ScopeItems:
		if len(d.Items) == 0 {
			add("items", "Choose at least one item.")
		}
	default:
		add("scope", "Choose what this discount applies to.")
	}
	if len(d.Items) > MaxItems {
		add("items", fmt.Sprintf("Choose up to %d items.", MaxItems))
	}
	if len(d.Exclusions) > MaxExclusions {
		add("exclusions", fmt.Sprintf("Exclude up to %d items.", MaxExclusions))
	}
	if len(d.Games) > MaxGames {
		add("games", fmt.Sprintf("Choose up to %d games.", MaxGames))
	}
	seenGames := map[string]bool{}
	for _, g := range d.Games {
		if !validID(g) || seenGames[g] {
			add("games", "Choose each game once.")
			break
		}
		seenGames[g] = true
	}
	for path, list := range map[string][]Target{"items": d.Items, "exclusions": d.Exclusions} {
		seen := map[Target]bool{}
		kind := ""
		for _, t := range list {
			if !validTarget(t) || seen[t] {
				add(path, "Choose each item once.")
				break
			}
			seen[t] = true
			// One kind per rule keeps the item picker and preview unambiguous.
			if path == "items" && kind != "" && kind != t.Kind {
				add(path, "Choose items of one kind: packages, custom services, shop products or accounts.")
				break
			}
			kind = t.Kind
		}
	}
	if d.StartsAt.IsZero() || d.StartsAt.Year() < 2020 || d.StartsAt.Year() > 9999 {
		add("starts_at", "Choose a start time.")
	}
	if d.EndsAt != nil && !d.EndsAt.After(d.StartsAt) {
		add("ends_at", "Choose an end after the start.")
	}
	return issues
}
