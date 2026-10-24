package discountmanager

import (
	"context"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/discount"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

// Preview outcomes for one item.
const (
	OutcomeDiscounted = "discounted"
	OutcomeBetter     = "better"
	OutcomeLimited    = "limited"
	OutcomeExcluded   = "excluded"
)

// PreviewInput previews a definition, optionally as an edit of a saved rule.
type PreviewInput struct {
	Definition discounts.Definition `json:"definition"`
	DiscountID string               `json:"discount_id,omitempty"`
	Version    int                  `json:"version,omitempty"`
	After      string               `json:"after,omitempty"`
}

// PreviewItem is one affected price with its outcome.
type PreviewItem struct {
	TargetView
	WithMinor   string `json:"with_minor,omitempty"`
	PercentOff  int    `json:"percent_off"`
	Outcome     string `json:"outcome"`
	FloorReason string `json:"floor_reason,omitempty"`
	FloorMinor  string `json:"floor_minor,omitempty"`
	Reason      string `json:"reason,omitempty"`
	BetterID    string `json:"better_id,omitempty"`
	BetterName  string `json:"better_name,omitempty"`
	BetterOff   int    `json:"better_percent_off,omitempty"`
}

// Overlap is another active rule touching the same items.
type Overlap struct {
	DiscountID string `json:"discount_id"`
	Name       string `json:"name"`
	Percent    int    `json:"percent"`
	Phase      string `json:"phase"`
	Items      int    `json:"items"`
}

// Counts summarises the preview across all pages.
type Counts struct {
	Boost     int            `json:"boost"`
	Shop      int            `json:"shop"`
	Accounts  int            `json:"accounts"`
	ByOutcome map[string]int `json:"by_outcome"`
}

// PreviewView is the server calculation staff confirm before prices change.
type PreviewView struct {
	PreviewHash string        `json:"preview_hash"`
	Counts      Counts        `json:"counts"`
	Overlaps    []Overlap     `json:"overlaps"`
	Items       []PreviewItem `json:"items"`
	Next        string        `json:"next"`
	Truncated   bool          `json:"truncated"`
}

// scopeFilter narrows enumeration to what a definition can reach.
func scopeFilter(d discounts.Definition) (map[string]bool, map[string]bool) {
	categories, games := map[string]bool{}, map[string]bool{}
	switch d.Scope {
	case discounts.ScopeCategory:
		categories[d.Category] = true
	case discounts.ScopeItems:
		for _, t := range d.Items {
			categories[t.Category()] = true
		}
	}
	for _, g := range d.Games {
		games[g] = true
	}
	return categories, games
}

// covers reports whether a rule's scope reaches an item, before exclusions.
func covers(d discounts.Definition, l discounts.Line) bool {
	open := d
	open.Exclusions = nil
	rule := discounts.Rule{Status: discounts.StatusActive, Definition: open}
	line := l
	line.SellerOwned = false
	return rule.Applies(line)
}

// Preview evaluates the definition as if live now against every other live
// rule. The hash binds a later save or activation to exactly this definition.
func (s *Store) Preview(ctx context.Context, p *identity.Principal, in PreviewInput) (out PreviewView, err error) {
	out.Items, out.Overlaps, out.Counts.ByOutcome = []PreviewItem{}, []Overlap{}, map[string]int{}
	if in.DiscountID != "" && !validID(in.DiscountID) || in.Version < 0 {
		return out, discounts.ErrInvalid
	}
	offset := 0
	if in.After != "" {
		if offset, err = strconv.Atoi(in.After); err != nil || offset < 0 || offset > maxItems {
			return out, discounts.ErrInvalid
		}
	}
	d := discounts.Normalize(in.Definition)
	err = s.auth.StaffTransaction(ctx, p, false, func(tx *ent.Tx, current *identity.Principal) error {
		if issues := discounts.Validate(d, maximum(current)); len(issues) > 0 {
			return &discounts.Invalid{Issues: issues}
		}
		version := 0
		if in.DiscountID != "" {
			row, e := tx.Discount.Get(ctx, in.DiscountID)
			if e != nil {
				return e
			}
			if row.Version != in.Version {
				return discounts.ErrConflict
			}
			version = row.Version
		}
		hash, e := s.previewHash(in.DiscountID, version, d)
		if e != nil {
			return e
		}
		out.PreviewHash = hash
		now := s.instant()
		set, e := discounts.Load(ctx, tx.Client(), now)
		if e != nil {
			return e
		}
		others, e := activeRules(ctx, tx.Client(), in.DiscountID, now)
		if e != nil {
			return e
		}
		categories, games := scopeFilter(d)
		items, e := inventory(ctx, tx.Client(), categories, games)
		if e != nil {
			return e
		}
		out.Truncated = len(items) >= maxItems
		candidate := discounts.Rule{ID: in.DiscountID, Version: version, Status: discounts.StatusActive, Definition: d}
		candidate.Definition.StartsAt, candidate.Definition.EndsAt = now.Add(-1), nil
		overlaps := map[string]*Overlap{}
		all := []PreviewItem{}
		for _, entry := range items {
			if !covers(d, entry.Line) {
				continue
			}
			result := evaluate(set, candidate, entry, in.DiscountID)
			all = append(all, result)
			out.Counts.ByOutcome[result.Outcome]++
			switch entry.category() {
			case discounts.CategoryBoost:
				out.Counts.Boost++
			case discounts.CategoryShop:
				out.Counts.Shop++
			case discounts.CategoryAccounts:
				out.Counts.Accounts++
			}
			if result.Outcome == OutcomeExcluded {
				continue
			}
			for _, other := range others {
				if other.Applies(entry.Line) {
					o := overlaps[other.ID]
					if o == nil {
						o = &Overlap{DiscountID: other.ID, Name: other.Definition.Name, Percent: other.Definition.Percent, Phase: other.Phase(now)}
						overlaps[other.ID] = o
					}
					o.Items++
				}
			}
		}
		for _, o := range overlaps {
			out.Overlaps = append(out.Overlaps, *o)
		}
		slices.SortFunc(out.Overlaps, func(a, b Overlap) int { return strings.Compare(a.Name+a.DiscountID, b.Name+b.DiscountID) })
		if offset > len(all) {
			offset = len(all)
		}
		page := all[offset:]
		if len(page) > 50 {
			page = page[:50]
			out.Next = strconv.Itoa(offset + 50)
		}
		out.Items = append(out.Items, page...)
		return nil
	})
	return out, err
}

// activeRules returns active, not-expired rules other than skip, including scheduled ones.
func activeRules(ctx context.Context, client *ent.Client, skip string, now time.Time) ([]discounts.Rule, error) {
	rows, err := client.Discount.Query().Where(discount.StatusEQ(discounts.StatusActive), discount.Or(discount.EndsAtIsNil(), discount.EndsAtGT(now))).Limit(discounts.MaxRules).All(ctx)
	if err != nil {
		return nil, err
	}
	out := []discounts.Rule{}
	for _, row := range rows {
		if row.ID == skip {
			continue
		}
		rule, parseErr := discounts.RuleFromRow(row)
		if parseErr != nil {
			return nil, parseErr
		}
		out = append(out, rule)
	}
	return out, nil
}

// evaluate decides one item's outcome: excluded, better elsewhere, limited by
// a floor or discounted by this rule.
func evaluate(set *discounts.Set, candidate discounts.Rule, entry item, skip string) PreviewItem {
	out := PreviewItem{TargetView: entry.view()}
	if entry.Unavailable != "" {
		out.Outcome, out.Reason = OutcomeExcluded, entry.Unavailable
		return out
	}
	if !candidate.Applies(entry.Line) {
		out.Outcome, out.Reason = OutcomeExcluded, excludedRule
		return out
	}
	if !entry.Priced {
		// Custom services have no price until a request; compare percents.
		percent, other := set.BestPercent(entry.Line.Target)
		out.PercentOff = candidate.Definition.Percent
		if other != nil && other.ID != skip && percent > candidate.Definition.Percent {
			out.Outcome, out.BetterID, out.BetterName, out.BetterOff = OutcomeBetter, other.ID, other.Definition.Name, percent
			return out
		}
		out.Outcome = OutcomeDiscounted
		return out
	}
	mine := candidate.Evaluate(entry.Line)
	other := set.Best(entry.Line, skip)
	if other != nil && (!mine.Saves() || other.Outcome.FinalMinor < mine.FinalMinor) {
		out.Outcome, out.BetterID, out.BetterName, out.BetterOff = OutcomeBetter, other.Rule.ID, other.Rule.Definition.Name, other.Outcome.PercentOff
		out.WithMinor, out.PercentOff = strconv.FormatInt(other.Outcome.FinalMinor, 10), other.Outcome.PercentOff
		return out
	}
	out.WithMinor, out.PercentOff = strconv.FormatInt(mine.FinalMinor, 10), mine.PercentOff
	switch {
	case !mine.Saves():
		out.Outcome, out.FloorReason = OutcomeLimited, discounts.FloorMinimum
		if entry.Line.Floor > 0 && entry.Line.Floor >= entry.Line.Original {
			out.FloorReason = entry.Line.FloorReason
		}
	case mine.FloorReason != "":
		out.Outcome, out.FloorReason = OutcomeLimited, mine.FloorReason
	default:
		out.Outcome = OutcomeDiscounted
	}
	if out.FloorReason == entry.Line.FloorReason && entry.Line.Floor > 0 {
		out.FloorMinor = strconv.FormatInt(entry.Line.Floor, 10)
	}
	return out
}
