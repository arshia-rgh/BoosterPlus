package discounts

import (
	"context"
	"encoding/json"
	"slices"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/discount"
)

// Rule is one stored discount with its parsed definition.
type Rule struct {
	ID         string
	Version    int
	Status     string
	CreatedAt  time.Time
	Definition Definition
}

// Phase derives scheduled/live/expired from the dates at one instant.
func (r Rule) Phase(now time.Time) string {
	switch {
	case now.Before(r.Definition.StartsAt):
		return PhaseScheduled
	case r.Definition.EndsAt != nil && !now.Before(*r.Definition.EndsAt):
		return PhaseExpired
	}
	return PhaseLive
}

// Live reports whether the rule changes prices at this instant.
func (r Rule) Live(now time.Time) bool {
	return r.Status == StatusActive && r.Phase(now) == PhaseLive
}

// Token is the opaque reference customers echo back as expected_discount.
func (r Rule) Token() string { return priceToken(r.ID, r.Version) }

// specificity orders ties: items > category+games > category > all+games > all.
func (r Rule) specificity() int {
	d := r.Definition
	switch d.Scope {
	case ScopeItems:
		return 5
	case ScopeCategory:
		if len(d.Games) > 0 {
			return 4
		}
		return 3
	}
	if len(d.Games) > 0 {
		return 2
	}
	return 1
}

// RuleFromRow parses a stored discount.
func RuleFromRow(row *ent.Discount) (Rule, error) {
	raw, err := json.Marshal(row.Definition)
	if err != nil {
		return Rule{}, err
	}
	var d Definition
	if err = json.Unmarshal(raw, &d); err != nil {
		return Rule{}, err
	}
	return Rule{ID: row.ID, Version: row.Version, Status: row.Status, CreatedAt: row.CreatedAt, Definition: Normalize(d)}, nil
}

// Line describes one authoritative price the caller is about to show or charge.
type Line struct {
	Target Target
	// GameID is the item's game, used by game-restricted rules.
	GameID   string
	Original int64
	// Floor is a cost floor (supplier cost or what PLAYORA paid); zero means none.
	Floor       int64
	FloorReason string
	// AccountBase selects the account arithmetic: the discount comes off the base.
	AccountBase int64
	// SellerOwned lines are never discounted by staff rules.
	SellerOwned bool
}

// Applies reports whether a rule's scope covers a line, ignoring dates.
func (r Rule) Applies(l Line) bool {
	d := r.Definition
	if l.SellerOwned || l.Target.Category() == "" {
		return false
	}
	gameID := l.GameID
	if gameID == "" {
		gameID = l.Target.GameID
	}
	switch d.Scope {
	case ScopeItems:
		return slices.Contains(d.Items, l.Target)
	case ScopeCategory:
		if d.Category != l.Target.Category() {
			return false
		}
	case ScopeAll:
	default:
		return false
	}
	if len(d.Games) > 0 && (gameID == "" || !slices.Contains(d.Games, gameID)) {
		return false
	}
	return !slices.Contains(d.Exclusions, l.Target)
}

// Evaluate applies one rule's percent to a line with its floors.
func (r Rule) Evaluate(l Line) Outcome {
	return evaluate(l, r.Definition.Percent)
}

func evaluate(l Line, percent int) Outcome {
	if l.AccountBase > 0 {
		return AccountApply(l.AccountBase, percent, l.Floor, l.FloorReason)
	}
	if l.Target.Kind == KindShopProduct {
		return ShopApply(l.Original, percent, l.Floor, l.FloorReason)
	}
	return Apply(l.Original, percent, l.Floor, l.FloorReason)
}

// Result is the winning discount for a line.
type Result struct {
	Rule    Rule
	Outcome Outcome
}

// better orders candidates: lowest price, then larger percent, then the more
// specific rule, then the oldest rule.
func better(a, b Result) bool {
	if a.Outcome.FinalMinor != b.Outcome.FinalMinor {
		return a.Outcome.FinalMinor < b.Outcome.FinalMinor
	}
	if a.Rule.Definition.Percent != b.Rule.Definition.Percent {
		return a.Rule.Definition.Percent > b.Rule.Definition.Percent
	}
	if a.Rule.specificity() != b.Rule.specificity() {
		return a.Rule.specificity() > b.Rule.specificity()
	}
	if !a.Rule.CreatedAt.Equal(b.Rule.CreatedAt) {
		return a.Rule.CreatedAt.Before(b.Rule.CreatedAt)
	}
	return a.Rule.ID < b.Rule.ID
}

// Set is the bounded live rule set read once per request.
type Set struct {
	Now   time.Time
	Rules []Rule
}

// Load reads active rules whose window includes now with one indexed query.
func Load(ctx context.Context, client *ent.Client, now time.Time) (*Set, error) {
	now = now.UTC()
	rows, err := client.Discount.Query().Where(discount.StatusEQ(StatusActive), discount.StartsAtLTE(now), discount.Or(discount.EndsAtIsNil(), discount.EndsAtGT(now))).
		Order(ent.Asc(discount.FieldCreatedAt), ent.Asc(discount.FieldID)).Limit(MaxRules).All(ctx)
	if err != nil {
		return nil, err
	}
	set := &Set{Now: now, Rules: make([]Rule, 0, len(rows))}
	for _, row := range rows {
		rule, parseErr := RuleFromRow(row)
		if parseErr != nil {
			return nil, parseErr
		}
		if rule.Live(now) {
			set.Rules = append(set.Rules, rule)
		}
	}
	return set, nil
}

// Best returns the live rule giving the lowest price, or nil when none saves.
// skip excludes one rule ID (used when previewing an edit of that rule).
func (s *Set) Best(l Line, skip string) *Result {
	if s == nil {
		return nil
	}
	var best *Result
	for _, rule := range s.Rules {
		if rule.ID == skip || !rule.Live(s.Now) || !rule.Applies(l) {
			continue
		}
		out := rule.Evaluate(l)
		if !out.Saves() {
			continue
		}
		candidate := Result{rule, out}
		if best == nil || better(candidate, *best) {
			best = &candidate
		}
	}
	return best
}

// Reaches reports whether any live rule can apply to items of a category, so
// callers skip cost-floor reads when no discount can change those prices.
func (s *Set) Reaches(category string) bool {
	if s == nil {
		return false
	}
	for _, rule := range s.Rules {
		if !rule.Live(s.Now) {
			continue
		}
		switch d := rule.Definition; d.Scope {
		case ScopeAll:
			return true
		case ScopeCategory:
			if d.Category == category {
				return true
			}
		case ScopeItems:
			for _, item := range d.Items {
				if item.Category() == category {
					return true
				}
			}
		}
	}
	return false
}

// BestPercent returns the best configured percent applying to a target whose
// price is not known yet (custom-boost services); zero when none applies.
func (s *Set) BestPercent(t Target) (int, *Rule) {
	if s == nil {
		return 0, nil
	}
	var winner *Rule
	for i := range s.Rules {
		rule := s.Rules[i]
		if !rule.Live(s.Now) || !rule.Applies(Line{Target: t}) {
			continue
		}
		if winner == nil || rule.Definition.Percent > winner.Definition.Percent || rule.Definition.Percent == winner.Definition.Percent && rule.specificity() > winner.specificity() {
			winner = &rule
		}
	}
	if winner == nil {
		return 0, nil
	}
	return winner.Definition.Percent, winner
}
