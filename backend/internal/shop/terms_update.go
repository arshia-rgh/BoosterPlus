package shop

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strconv"
	"strings"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/game"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopproduct"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierpricereview"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/resale"
)

// The shop defaults that were published before refunds moved to the USD
// wallet. Only these exact texts, or an empty field, are ever replaced.
const (
	oldRefundTerms = "If PLAYORA fails an agreed item, quantity, compatibility, access or guaranteed delivery condition, we refund 100% of the affected order purchase payment, even if part was delivered. PLAYORA covers the outgoing refund fee. By default the refund uses the original crypto asset and original units allocated to the order; a different basis needs your express agreement. We investigate wrong-recipient information on evidence. Verified damage caused by our delivery is assessed for separate fair monetary compensation. Contact the order's Help conversation or support@playoragames.com; an interface reporting limit does not erase accepted protections."
	oldFees        = "The confirmed shop price is the total payable to PLAYORA. Account-sale buyer/seller commissions do not apply. PLAYORA covers processing and outgoing protected-refund costs; separately charged wallet/exchange sending fees remain your responsibility. No undisclosed delivery, cancellation or administration fee is added after acceptance."
)

// TermsListing is one product in a terms report.
type TermsListing struct {
	ID       string `json:"id"`
	Title    string `json:"title"`
	State    string `json:"state"`
	Template bool   `json:"template"`
	// Publish and Draft name the fields to replace in the publication and in
	// the saved draft. Other names fields whose wording is neither the known
	// old text nor the approved one; they are left alone.
	Publish []string `json:"publish"`
	Draft   []string `json:"draft"`
	Other   []string `json:"other"`
	// Reason says why the product was skipped or kept.
	Reason string `json:"reason,omitempty"`
}

// TermsReport lists what a terms update found and changed.
type TermsReport struct {
	Executed bool `json:"executed"`
	// Templates are the automation's artwork and terms templates.
	Templates []TermsListing `json:"templates"`
	// Change lists the products to change, templates first.
	Change []TermsListing `json:"change"`
	// Changed were updated by this run. Skipped have an open price quote or
	// changed meanwhile and need another run.
	Changed []TermsListing `json:"changed"`
	Skipped []TermsListing `json:"skipped"`
	// Other have wording that staff must review; it is never replaced.
	Other []TermsListing `json:"other"`
	// Unsupported are products without a supplier. Staff edit those.
	Unsupported []TermsListing `json:"unsupported"`
	// Unmatched are requested ids that are no published or paused product of
	// this game.
	Unmatched []string `json:"unmatched"`
	// Stopped is true when a template was skipped, so nothing after it ran.
	Stopped bool `json:"stopped"`
}

// replaceTerms puts the approved shop texts into policy where the known old
// text or nothing stands. It names the replaced fields and the ones with any
// other wording.
func replaceTerms(policy *Policy) (replaced, other []string) {
	approved := resale.ShopAgreementDefaults()
	replaced, other = []string{}, []string{}
	for _, field := range []struct {
		name, old string
		value     *string
	}{{"refund_terms", oldRefundTerms, &policy.RefundTerms}, {"fees", oldFees, &policy.Fees}, {"review_terms", "", &policy.ReviewTerms}} {
		switch text := approved[field.name]; {
		case *field.value == text:
		case *field.value == field.old || strings.TrimSpace(*field.value) == "":
			*field.value = text
			replaced = append(replaced, field.name)
		default:
			other = append(other, field.name)
		}
	}
	return replaced, other
}

// UpdateTerms publishes the approved refund, fee and review texts on a game's
// published and paused supplier products (owner, 24 December 2026, cards #171
// and #1003). Nothing else in the publication or the saved draft changes, and
// accepted orders keep their own snapshots. Without execute it only reports.
// With execute, only ids from a reviewed report are changed, templates first:
// if one is skipped the run stops, so automation cannot keep copying old text.
func (s *Store) UpdateTerms(ctx context.Context, gameSlug, operator string, execute bool, ids []string) (out TermsReport, err error) {
	// The audit column holds 80 characters, "operator:" included.
	if gameSlug == "" || len(operator) < 3 || len(operator) > 71 || len(ids) > 5000 || execute && len(ids) == 0 || slices.ContainsFunc(ids, func(id string) bool { return !validID(id) }) {
		return out, ErrInvalid
	}
	var rows map[string]*ent.ShopProduct
	err = s.auth.SystemTransaction(ctx, func(tx *ent.Tx) error {
		// The transaction may run again, so each attempt starts a new report.
		out = TermsReport{Executed: execute, Templates: []TermsListing{}, Change: []TermsListing{}, Changed: []TermsListing{}, Skipped: []TermsListing{}, Other: []TermsListing{}, Unsupported: []TermsListing{}, Unmatched: []string{}}
		rows = map[string]*ent.ShopProduct{}
		return s.termsReport(ctx, tx, gameSlug, ids, rows, &out)
	})
	if err != nil || !execute {
		return out, err
	}
	// A template left out of the list would keep spreading the old text.
	for _, item := range out.Templates {
		if len(item.Publish) > 0 && !slices.Contains(ids, item.ID) {
			return out, fmt.Errorf("--ids must include template %s, which still has the old text: %w", item.ID, ErrInvalid)
		}
	}
	for _, item := range out.Change {
		e := s.updateListingTerms(ctx, rows[item.ID], operator)
		if e == nil {
			out.Changed = append(out.Changed, item)
			continue
		}
		if item.Reason = skipReason(e); item.Reason == "" {
			return out, e
		}
		out.Skipped = append(out.Skipped, item)
		if item.Template {
			out.Stopped = true
			return out, nil
		}
	}
	return out, nil
}

// skipReason names why a product is left for later; other errors stop the run.
func skipReason(err error) string {
	switch {
	case errors.Is(err, errSkipped):
		return "open_quote_or_changed"
	case publicationProblem(err):
		return "publication_rules"
	default:
		return ""
	}
}

// termsRead is a current publication with its replaced terms. No fields means
// the publication already has the approved texts.
type termsRead struct {
	source publishedSource
	value  Definition
	fields []string
}

// readTerms is shared by the report and the run, so both refuse the same
// products: the supplier source must match and the result must be publishable.
func readTerms(ctx context.Context, tx *ent.Tx, row *ent.ShopProduct) (out termsRead, err error) {
	current, err := tx.ShopProductRelease.Get(ctx, row.CurrentRelease)
	if err != nil {
		return out, err
	}
	if out.value, err = definition(current.Data); err != nil {
		return out, err
	}
	legacy, err := tx.SupplierBinding.Get(ctx, current.ID)
	if err != nil && !ent.IsNotFound(err) {
		return out, err
	}
	shared, err := tx.SupplierRoutingBinding.Get(ctx, current.ID)
	if err != nil && !ent.IsNotFound(err) {
		return out, err
	}
	if out.source, err = sourceForRelease(row, current, out.value, legacy, shared); err != nil {
		return out, err
	}
	if out.fields, _ = replaceTerms(&out.value.Policy); len(out.fields) == 0 {
		return out, nil
	}
	if issues := validateCurrentPublication(out.value); len(issues) > 0 {
		return out, &Invalid{issues}
	}
	return out, checkArtwork(ctx, tx.Client(), out.value)
}

func (s *Store) termsReport(ctx context.Context, tx *ent.Tx, gameSlug string, ids []string, rows map[string]*ent.ShopProduct, out *TermsReport) error {
	g, err := tx.Game.Query().Where(game.SlugEQ(gameSlug), game.ArchivedEQ(false)).Only(ctx)
	if err != nil {
		return err
	}
	rule, err := tx.ShopAutomationRule.Get(ctx, g.ID)
	if err != nil && !ent.IsNotFound(err) {
		return err
	}
	templates := templateIDs(rule)
	products, err := tx.ShopProduct.Query().Where(shopproduct.GameIDEQ(g.ID), shopproduct.StateIn("published", "paused"), shopproduct.CurrentReleaseNEQ("")).Order(ent.Asc(shopproduct.FieldID)).Limit(5001).All(ctx)
	if err != nil {
		return err
	}
	if len(products) > 5000 {
		return ErrConflict
	}
	for _, id := range ids {
		if !slices.ContainsFunc(products, func(row *ent.ShopProduct) bool { return row.ID == id }) {
			out.Unmatched = append(out.Unmatched, id)
		}
	}
	for _, row := range products {
		release, e := tx.ShopProductRelease.Get(ctx, row.CurrentRelease)
		if e != nil {
			return e
		}
		value, e := definition(release.Data)
		if e != nil {
			return e
		}
		saved, e := definition(row.Draft)
		if e != nil {
			return e
		}
		item := TermsListing{ID: row.ID, Title: row.Title, State: row.State, Template: slices.Contains(templates, row.ID)}
		var draftOther []string
		item.Publish, item.Other = replaceTerms(&value.Policy)
		item.Draft, draftOther = replaceTerms(&saved.Policy)
		for _, name := range draftOther {
			item.Other = append(item.Other, "draft."+name)
		}
		if item.Template {
			out.Templates = append(out.Templates, item)
		}
		if len(ids) > 0 && !slices.Contains(ids, row.ID) {
			continue
		}
		if value.Supplier == nil {
			if len(item.Publish)+len(item.Draft)+len(item.Other) > 0 {
				out.Unsupported = append(out.Unsupported, item)
			}
			continue
		}
		if len(item.Other) > 0 {
			out.Other = append(out.Other, item)
		}
		if len(item.Publish)+len(item.Draft) == 0 {
			continue
		}
		rows[row.ID] = row
		out.Change = append(out.Change, item)
		if out.Executed {
			continue
		}
		// The report also names what a run would skip right now.
		if e = s.automationQuoteFence(ctx, tx, row); e == nil {
			_, e = readTerms(ctx, tx, row)
		}
		if item.Reason = skipReason(e); item.Reason != "" {
			out.Skipped = append(out.Skipped, item)
		} else if e != nil {
			return e
		}
	}
	slices.SortStableFunc(out.Change, func(a, b TermsListing) int {
		switch {
		case a.Template == b.Template:
			return 0
		case a.Template:
			return -1
		default:
			return 1
		}
	})
	return nil
}

// updateListingTerms changes one product under its observed version. An open
// price quote defers it, so no customer checkout is interrupted.
func (s *Store) updateListingTerms(ctx context.Context, seen *ent.ShopProduct, operator string) error {
	return s.auth.SystemTransaction(ctx, func(tx *ent.Tx) error {
		row, err := tx.ShopProduct.Get(ctx, seen.ID)
		if err != nil {
			return err
		}
		if row.Version != seen.Version || row.CurrentRelease != seen.CurrentRelease || row.State != seen.State {
			return errSkipped
		}
		if err = s.automationQuoteFence(ctx, tx, row); err != nil {
			return err
		}
		saved, err := definition(row.Draft)
		if err != nil {
			return err
		}
		draftFields, _ := replaceTerms(&saved.Policy)
		releaseID, fields, err := s.publishTerms(ctx, tx, row)
		if err != nil {
			return err
		}
		now := s.now()
		update := tx.ShopProduct.UpdateOne(row).Where(shopproduct.VersionEQ(row.Version), shopproduct.StateEQ(row.State)).AddVersion(1).SetCurrentRelease(releaseID).SetUpdatedAt(now)
		if len(draftFields) > 0 {
			data, e := document(saved)
			if e != nil {
				return e
			}
			update.SetDraft(data)
		}
		next, err := update.Save(ctx)
		if ent.IsNotFound(err) {
			return errSkipped
		}
		if err != nil {
			return err
		}
		action := "publish"
		if releaseID == row.CurrentRelease {
			action = "saved"
		}
		if _, err = tx.ShopProductEvent.Create().SetProductID(row.ID).SetVersion(next.Version).SetAction(action).SetActorID("").SetNote("Refund, fee and review terms replaced with the approved shop terms.").SetCreatedAt(now).Save(ctx); err != nil {
			return err
		}
		_, err = tx.AuthAudit.Create().SetID(uuid.NewString()).SetActorID("").SetActorReference("operator:" + operator).SetAction("shop_product_terms_updated").SetTargetID(row.ID).SetMetadata(map[string]string{"previous_release": row.CurrentRelease, "release": releaseID, "version": strconv.Itoa(next.Version), "published_fields": strings.Join(fields, ","), "draft_fields": strings.Join(draftFields, ",")}).SetCreatedAt(now).Save(ctx)
		return err
	})
}

// publishTerms copies the current publication, its supplier source and price
// evidence into a new release that differs only in the replaced terms. The
// latest price check moves with it: a purchase hold and the availability proof
// both count only for the release they name.
func (s *Store) publishTerms(ctx context.Context, tx *ent.Tx, row *ent.ShopProduct) (string, []string, error) {
	seen, err := readTerms(ctx, tx, row)
	if err != nil || len(seen.fields) == 0 {
		return row.CurrentRelease, seen.fields, err
	}
	data, err := document(seen.value)
	if err != nil {
		return "", nil, err
	}
	now := s.now()
	release, err := tx.ShopProductRelease.Create().SetProductID(row.ID).SetVersion(row.Version + 1).SetData(data).SetCreatedAt(now).Save(ctx)
	if ent.IsConstraintError(err) {
		return "", nil, errSkipped
	}
	if err != nil {
		return "", nil, err
	}
	switch {
	case seen.source.shared != nil:
		_, err = tx.SupplierRoutingBinding.Create().SetID(release.ID).SetReleaseID(release.ID).SetShopProductID(row.ID).SetData(seen.source.shared.Data).SetCreatedAt(now).Save(ctx)
	case seen.source.legacy != nil:
		_, err = tx.SupplierBinding.Create().SetID(release.ID).SetReleaseID(release.ID).SetShopProductID(row.ID).SetData(seen.source.legacy.Data).SetCreatedAt(now).Save(ctx)
	default:
		err = ErrConflict // Products without a supplier are never changed here.
	}
	if err != nil {
		return "", nil, err
	}
	// A review of an older release holds nothing and stays where it is.
	_, err = tx.SupplierPriceReview.Update().Where(supplierpricereview.IDEQ(row.ID), supplierpricereview.ReleaseIDEQ(row.CurrentRelease)).AddVersion(1).SetReleaseID(release.ID).SetUpdatedAt(now).Save(ctx)
	return release.ID, seen.fields, err
}
