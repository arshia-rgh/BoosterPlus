package shop

import (
	"context"
	"net/http"
	"slices"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/game"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// AutomationRuleView describes prospective catalog authority, never a purchase.
type AutomationRuleView struct {
	GameID         string            `json:"game_id"`
	Game           string            `json:"game"`
	Supported      bool              `json:"supported"`
	Version        int               `json:"version"`
	Enabled        bool              `json:"enabled"`
	MarkupBPS      int               `json:"markup_bps"`
	Templates      map[string]string `json:"templates"`
	TemplateTitles map[string]string `json:"template_titles"`
	UpdatedAt      time.Time         `json:"updated_at"`
	LastRunAt      *time.Time        `json:"last_run_at,omitempty"`
	Summary        map[string]int    `json:"summary,omitempty"`
	Issue          string            `json:"issue"`
}

// AutomationRuleInput defines prospective catalog publication settings.
type AutomationRuleInput struct {
	Version   int               `json:"version"`
	Enabled   bool              `json:"enabled"`
	MarkupBPS int               `json:"markup_bps"`
	Templates map[string]string `json:"templates"`
}

func (s *Store) automationRuleView(ctx context.Context, tx *ent.Tx, g *ent.Game, row *ent.ShopAutomationRule) (AutomationRuleView, error) {
	out := AutomationRuleView{GameID: g.ID, Game: g.Name, Supported: g.Slug == "mobile-legends", MarkupBPS: suppliers.DefaultMarkupBPS, Templates: map[string]string{}, TemplateTitles: map[string]string{}}
	if row == nil {
		return out, nil
	}
	out.Version, out.Enabled, out.MarkupBPS, out.Templates, out.UpdatedAt, out.LastRunAt, out.Issue = row.Version, row.Enabled, row.MarkupBps, row.Templates, row.UpdatedAt, row.LastRunAt, row.Issue
	if row.Summary != nil {
		// Only the published counts; internal pass counters stay private.
		out.Summary = map[string]int{"published": row.Summary["published"], "updated": row.Summary["updated"], "exceptions": row.Summary["exceptions"], "nexus_updated": row.Summary["nexus_updated"]}
	}
	for family, id := range row.Templates {
		p, e := tx.ShopProduct.Get(ctx, id)
		if ent.IsNotFound(e) {
			continue
		}
		if e != nil {
			return out, e
		}
		if p.GameID == g.ID {
			out.TemplateTitles[family] = p.Title
		}
	}
	return out, nil
}

// AutomationRules lists staff-visible game automation settings.
func (s *Store) AutomationRules(ctx context.Context, p *identity.Principal) (out []AutomationRuleView, err error) {
	out = []AutomationRuleView{}
	err = s.auth.StaffTransaction(ctx, p, false, func(tx *ent.Tx, _ *identity.Principal) error {
		games, e := tx.Game.Query().Where(game.ArchivedEQ(false)).Order(ent.Asc(game.FieldName)).Limit(200).All(ctx)
		if e != nil {
			return e
		}
		for _, g := range games {
			row, e := tx.ShopAutomationRule.Get(ctx, g.ID)
			if e != nil && !ent.IsNotFound(e) {
				return e
			}
			view, e := s.automationRuleView(ctx, tx, g, row)
			if e != nil {
				return e
			}
			out = append(out, view)
		}
		return nil
	})
	return out, err
}

// SaveAutomationRule updates a versioned recipe after recent staff verification.
func (s *Store) SaveAutomationRule(ctx context.Context, p *identity.Principal, id string, input AutomationRuleInput) (out AutomationRuleView, err error) {
	if !validID(id) || input.Version < 0 || input.MarkupBPS < 0 || input.MarkupBPS > 100000 || len(input.Templates) > 4 {
		return out, ErrInvalid
	}
	if input.Enabled && len(input.Templates) == 0 {
		return out, &Invalid{[]Issue{{"templates", "Choose at least one published product as the artwork and terms template."}}}
	}
	err = s.auth.StaffTransaction(ctx, p, true, func(tx *ent.Tx, current *identity.Principal) error {
		g, e := tx.Game.Get(ctx, id)
		if e != nil {
			return e
		}
		row, e := tx.ShopAutomationRule.Get(ctx, id)
		if e != nil && !ent.IsNotFound(e) {
			return e
		}
		if row == nil && input.Version != 0 || row != nil && row.Version != input.Version {
			return ErrConflict
		}
		if (input.Enabled || row == nil) && (g.Archived || g.Slug != "mobile-legends") {
			return &Invalid{[]Issue{{"game_id", "Automatic product matching is currently supported for Mobile Legends only."}}}
		}
		for family, productID := range input.Templates {
			if !slices.Contains([]string{"diamonds", "weekly_pass", "twilight_pass", "code"}, family) || !validID(productID) {
				return ErrInvalid
			}
			// Losing a template must never prevent the operator from pausing a rule.
			if input.Enabled {
				if e = s.automationTemplate(ctx, tx, id, family, productID); e != nil {
					return e
				}
			}
		}
		now := s.now()
		if row == nil {
			row, e = tx.ShopAutomationRule.Create().SetID(id).SetEnabled(input.Enabled).SetMarkupBps(input.MarkupBPS).SetTemplates(input.Templates).SetUpdatedBy(current.User.ID).SetCreatedAt(now).SetUpdatedAt(now).Save(ctx)
		} else {
			row, e = tx.ShopAutomationRule.UpdateOne(row).AddVersion(1).SetEnabled(input.Enabled).SetMarkupBps(input.MarkupBPS).SetTemplates(input.Templates).SetUpdatedBy(current.User.ID).SetLeaseOwner("").ClearLeaseUntil().SetIssue("").SetUpdatedAt(now).Save(ctx)
		}
		if e != nil {
			return e
		}
		if _, e = tx.AuthAudit.Create().SetID(uuid.NewString()).SetActorID(current.User.ID).SetAction("shop_automation_rule_saved").SetTargetID(id).SetMetadata(map[string]string{"enabled": boolText(input.Enabled)}).SetCreatedAt(now).Save(ctx); e != nil {
			return e
		}
		out, e = s.automationRuleView(ctx, tx, g, row)
		return e
	})
	return out, err
}

func boolText(value bool) string {
	if value {
		return "true"
	}
	return "false"
}

func (s *Store) automationTemplate(ctx context.Context, tx *ent.Tx, gameID, family, id string) error {
	if !slices.Contains([]string{"diamonds", "weekly_pass", "twilight_pass", "code"}, family) || !validID(id) {
		return ErrInvalid
	}
	p, e := tx.ShopProduct.Get(ctx, id)
	if e != nil {
		return e
	}
	if p.GameID != gameID || p.State != "published" || p.CurrentRelease == "" {
		return &Invalid{[]Issue{{"templates." + family, "Choose a published product from this game."}}}
	}
	release, e := tx.ShopProductRelease.Get(ctx, p.CurrentRelease)
	if e != nil {
		return e
	}
	value, e := definition(release.Data)
	if e != nil {
		return e
	}
	if issues := validateCurrentPublication(value); len(issues) > 0 {
		return &Invalid{[]Issue{{"templates." + family, "The template needs approved artwork and current published terms."}}}
	}
	if e = checkArtwork(ctx, tx.Client(), value); e != nil {
		return e
	}
	shared, e := tx.SupplierRoutingBinding.Get(ctx, release.ID)
	if e == nil && shared.Data != nil {
		if automationTemplateFamily(shared.Data.Identity.Benefit) != family {
			return ErrInvalid
		}
		return nil
	}
	if e != nil && !ent.IsNotFound(e) {
		return e
	}
	binding, e := tx.SupplierBinding.Get(ctx, release.ID)
	if e != nil {
		return e
	}
	if binding.Data == nil {
		return ErrInvalid
	}
	mapped, e := suppliers.AutomaticMLBBMapping(binding.Data.Connection, gameID, binding.Data.Product, binding.Data.OfferID)
	if e != nil || automationTemplateFamily(mapped.Family) != family {
		return &Invalid{[]Issue{{"templates." + family, "Choose a product matching this product kind."}}}
	}
	return nil
}

func (s *Store) automationRulesHTTP(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
	rows, e := s.AutomationRules(r.Context(), p)
	if e != nil {
		return e
	}
	return write(w, http.StatusOK, map[string]any{"rules": rows})
}
func (s *Store) automationSaveHTTP(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
	r.Body = http.MaxBytesReader(w, r.Body, 8192)
	var input struct {
		Version   *int              `json:"version"`
		Enabled   *bool             `json:"enabled"`
		MarkupBPS *int              `json:"markup_bps"`
		Templates map[string]string `json:"templates"`
	}
	if e := read(r, &input); e != nil {
		return e
	}
	if input.Version == nil || input.Enabled == nil || input.MarkupBPS == nil || input.Templates == nil {
		return ErrInvalid
	}
	out, e := s.SaveAutomationRule(r.Context(), p, r.PathValue("game"), AutomationRuleInput{Version: *input.Version, Enabled: *input.Enabled, MarkupBPS: *input.MarkupBPS, Templates: input.Templates})
	if e != nil {
		return e
	}
	return write(w, http.StatusOK, out)
}
func (s *Store) automationRunHTTP(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
	var input struct {
		Version int `json:"version"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 1024)
	if e := read(r, &input); e != nil {
		return e
	}
	if e := s.RequestShopAutomation(r.Context(), p, r.PathValue("game"), input.Version); e != nil {
		return e
	}
	return write(w, http.StatusAccepted, map[string]bool{"queued": true})
}

func automationTemplateFamily(family string) string {
	switch family {
	case "diamonds":
		return "diamonds"
	case "diamond-code":
		return "code"
	case "weekly-diamond-pass":
		return "weekly_pass"
	case "twilight-pass":
		return "twilight_pass"
	default:
		return ""
	}
}
