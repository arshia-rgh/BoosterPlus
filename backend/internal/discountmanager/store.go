// Package discountmanager is the staff discount manager: versioned rules,
// previews of affected prices, effective-discount lookups and the item picker.
package discountmanager

import (
	"context"
	"encoding/json"
	"strconv"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/discount"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/discountrevision"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/sellerdiscount"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/user"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/resale"
)

// Store applies live staff authorization and recent verification to every change.
type Store struct {
	client *ent.Client
	auth   *identity.Service
	now    func() time.Time
}

// New never migrates or seeds discounts.
func New(c *ent.Client, a *identity.Service, now func() time.Time) *Store {
	if now == nil {
		now = time.Now
	}
	return &Store{c, a, now}
}

func (s *Store) instant() time.Time { return s.now().UTC().Truncate(time.Microsecond) }

// View is the staff projection of one rule.
type View struct {
	ID            string               `json:"id"`
	Version       int                  `json:"version"`
	Status        string               `json:"status"`
	Phase         string               `json:"phase"`
	Definition    discounts.Definition `json:"definition"`
	CreatedAt     time.Time            `json:"created_at"`
	UpdatedAt     time.Time            `json:"updated_at"`
	UpdatedBy     string               `json:"updated_by"`
	UpdatedByName string               `json:"updated_by_name"`
}

// Listing is a bounded page of rules.
type Listing struct {
	Items       []View `json:"items"`
	Next        string `json:"next"`
	SellerQueue int    `json:"seller_requests"`
}

// Revision is one history entry.
type Revision struct {
	Version    int                  `json:"version"`
	Status     string               `json:"status"`
	Action     string               `json:"action"`
	Definition discounts.Definition `json:"definition"`
	ActorID    string               `json:"actor_id"`
	ActorName  string               `json:"actor_name"`
	CreatedAt  time.Time            `json:"created_at"`
}

// CreateInput is idempotent per staff member and request key.
type CreateInput struct {
	RequestKey  string               `json:"request_key"`
	Definition  discounts.Definition `json:"definition"`
	PreviewHash string               `json:"preview_hash,omitempty"`
	Activate    bool                 `json:"activate"`
}

// SaveInput replaces the definition of a known version.
type SaveInput struct {
	Version     int                  `json:"version"`
	Definition  discounts.Definition `json:"definition"`
	PreviewHash string               `json:"preview_hash,omitempty"`
}

// ActionInput confirms the observed version of a state change.
type ActionInput struct {
	Version     int    `json:"version"`
	PreviewHash string `json:"preview_hash,omitempty"`
}

func maximum(p *identity.Principal) int {
	if identity.Require(p, "owner") == nil {
		return discounts.OwnerMaximum
	}
	return discounts.AdminMaximum
}

func document(value any) (map[string]any, error) {
	raw, err := json.Marshal(value)
	if err != nil {
		return nil, err
	}
	var out map[string]any
	err = json.Unmarshal(raw, &out)
	return out, err
}

func definitionOf(data map[string]any) (discounts.Definition, error) {
	raw, err := json.Marshal(data)
	if err != nil {
		return discounts.Definition{}, err
	}
	var d discounts.Definition
	err = json.Unmarshal(raw, &d)
	return discounts.Normalize(d), err
}

func validID(v string) bool { id, e := uuid.Parse(v); return e == nil && id.String() == v }

// previewHash binds a preview to one exact definition of one rule version.
func (s *Store) previewHash(id string, version int, d discounts.Definition) (string, error) {
	raw, err := json.Marshal(struct {
		ID         string
		Version    int
		Definition discounts.Definition
	}{id, version, discounts.Normalize(d)})
	if err != nil {
		return "", err
	}
	return s.auth.RequestDigest("discount-preview", raw), nil
}

func (s *Store) names(ctx context.Context, client *ent.Client, ids ...string) (map[string]string, error) {
	out := map[string]string{}
	rows, err := client.User.Query().Where(user.IDIn(ids...)).Select(user.FieldID, user.FieldDisplayName, user.FieldEmail).All(ctx)
	if err != nil {
		return out, err
	}
	for _, row := range rows {
		out[row.ID] = row.DisplayName
		if out[row.ID] == "" {
			out[row.ID] = row.Email
		}
	}
	return out, nil
}

func (s *Store) view(row *ent.Discount, names map[string]string) (View, error) {
	rule, err := discounts.RuleFromRow(row)
	if err != nil {
		return View{}, err
	}
	return View{ID: row.ID, Version: row.Version, Status: row.Status, Phase: rule.Phase(s.instant()), Definition: rule.Definition, CreatedAt: row.CreatedAt, UpdatedAt: row.UpdatedAt, UpdatedBy: row.UpdatedBy, UpdatedByName: names[row.UpdatedBy]}, nil
}

// List returns at most 50 rules of one tab: active, scheduled, paused, ended,
// draft or archived. Expired active rules appear under ended.
func (s *Store) List(ctx context.Context, p *identity.Principal, tab, category, after string) (out Listing, err error) {
	out.Items = []View{}
	if !map[string]bool{"active": true, "scheduled": true, "paused": true, "ended": true, "draft": true, "archived": true}[tab] {
		return out, discounts.ErrInvalid
	}
	if category != "" && category != discounts.CategoryBoost && category != discounts.CategoryShop && category != discounts.CategoryAccounts {
		return out, discounts.ErrInvalid
	}
	offset := 0
	if after != "" {
		offset, err = strconv.Atoi(after)
		if err != nil || offset < 0 || offset > discounts.MaxRules*2 {
			return out, discounts.ErrInvalid
		}
	}
	err = s.auth.StaffTransaction(ctx, p, false, func(tx *ent.Tx, _ *identity.Principal) error {
		now := s.instant()
		q := tx.Discount.Query()
		switch tab {
		case "active":
			q.Where(discount.StatusEQ(discounts.StatusActive), discount.StartsAtLTE(now), discount.Or(discount.EndsAtIsNil(), discount.EndsAtGT(now)))
		case "scheduled":
			q.Where(discount.StatusEQ(discounts.StatusActive), discount.StartsAtGT(now))
		case "paused":
			q.Where(discount.StatusEQ(discounts.StatusPaused))
		case "ended":
			q.Where(discount.Or(discount.StatusEQ(discounts.StatusEnded), discount.And(discount.StatusEQ(discounts.StatusActive), discount.EndsAtLTE(now))))
		case "draft":
			q.Where(discount.StatusEQ(discounts.StatusDraft))
		case "archived":
			q.Where(discount.StatusEQ(discounts.StatusArchived))
		}
		rows, e := q.Order(ent.Desc(discount.FieldUpdatedAt), ent.Asc(discount.FieldID)).All(ctx)
		if e != nil {
			return e
		}
		filtered := []*ent.Discount{}
		for _, row := range rows {
			if category != "" {
				rule, parseErr := discounts.RuleFromRow(row)
				if parseErr != nil {
					return parseErr
				}
				d := rule.Definition
				if d.Scope == discounts.ScopeCategory && d.Category != category || d.Scope == discounts.ScopeItems && len(d.Items) > 0 && d.Items[0].Category() != category {
					continue
				}
			}
			filtered = append(filtered, row)
		}
		if offset > len(filtered) {
			offset = len(filtered)
		}
		page := filtered[offset:]
		if len(page) > 50 {
			page = page[:50]
			out.Next = strconv.Itoa(offset + 50)
		}
		ids := []string{}
		for _, row := range page {
			ids = append(ids, row.UpdatedBy)
		}
		names, e := s.names(ctx, tx.Client(), ids...)
		if e != nil {
			return e
		}
		for _, row := range page {
			view, viewErr := s.view(row, names)
			if viewErr != nil {
				return viewErr
			}
			out.Items = append(out.Items, view)
		}
		if e = resale.ReconcileSellerDiscountRequests(ctx, tx, now); e != nil {
			return e
		}
		out.SellerQueue, e = tx.SellerDiscount.Query().Where(sellerdiscount.StateEQ(discounts.SellerPending)).Count(ctx)
		return e
	})
	return out, err
}

// Get returns one rule.
func (s *Store) Get(ctx context.Context, p *identity.Principal, id string) (out View, err error) {
	if !validID(id) {
		return out, discounts.ErrInvalid
	}
	err = s.auth.StaffTransaction(ctx, p, false, func(tx *ent.Tx, _ *identity.Principal) error {
		row, e := tx.Discount.Get(ctx, id)
		if e != nil {
			return e
		}
		names, e := s.names(ctx, tx.Client(), row.UpdatedBy)
		if e != nil {
			return e
		}
		out, e = s.view(row, names)
		return e
	})
	return out, err
}

// History returns up to 20 revisions, newest first.
func (s *Store) History(ctx context.Context, p *identity.Principal, id string, before int) (out []Revision, err error) {
	out = []Revision{}
	if !validID(id) || before < 0 {
		return out, discounts.ErrInvalid
	}
	err = s.auth.StaffTransaction(ctx, p, false, func(tx *ent.Tx, _ *identity.Principal) error {
		q := tx.DiscountRevision.Query().Where(discountrevision.DiscountIDEQ(id)).Order(ent.Desc(discountrevision.FieldVersion)).Limit(20)
		if before > 0 {
			q.Where(discountrevision.VersionLT(before))
		}
		rows, e := q.All(ctx)
		if e != nil {
			return e
		}
		ids := []string{}
		for _, row := range rows {
			ids = append(ids, row.ActorID)
		}
		names, e := s.names(ctx, tx.Client(), ids...)
		if e != nil {
			return e
		}
		for _, row := range rows {
			d, parseErr := definitionOf(row.Definition)
			if parseErr != nil {
				return parseErr
			}
			out = append(out, Revision{Version: row.Version, Status: row.Status, Action: row.Action, Definition: d, ActorID: row.ActorID, ActorName: names[row.ActorID], CreatedAt: row.CreatedAt})
		}
		return nil
	})
	return out, err
}

// reachesAccounts reports whether a definition can change account prices.
func reachesAccounts(d discounts.Definition) bool {
	switch d.Scope {
	case discounts.ScopeAll:
		return true
	case discounts.ScopeCategory:
		return d.Category == discounts.CategoryAccounts
	}
	return len(d.Items) > 0 && d.Items[0].Kind == discounts.KindAccount
}

// checkTargets refuses unknown items and seller-owned listings, which staff
// rules never discount.
func checkTargets(ctx context.Context, client *ent.Client, d discounts.Definition) error {
	if d.Scope != discounts.ScopeItems && len(d.Exclusions) == 0 {
		return nil
	}
	categories := map[string]bool{}
	for _, t := range append(append([]discounts.Target{}, d.Items...), d.Exclusions...) {
		categories[t.Category()] = true
	}
	items, err := inventory(ctx, client, categories, nil)
	if err != nil {
		return err
	}
	known := map[discounts.Target]item{}
	for _, entry := range items {
		known[entry.Line.Target] = entry
	}
	for _, t := range d.Items {
		entry, ok := known[t]
		if !ok {
			return &discounts.Invalid{Issues: []discounts.Issue{{Path: "items", Message: "Choose an existing published item."}}}
		}
		if entry.Unavailable == excludedSeller {
			return &discounts.Invalid{Issues: []discounts.Issue{{Path: "items", Message: "Seller accounts use their own discounts."}}}
		}
	}
	return nil
}

func (s *Store) revise(ctx context.Context, tx *ent.Tx, actor string, row *ent.Discount, action string, previous discounts.Definition) error {
	if _, err := tx.DiscountRevision.Create().SetID(uuid.NewString()).SetDiscountID(row.ID).SetVersion(row.Version).SetStatus(row.Status).SetAction(action).SetDefinition(row.Definition).SetActorID(actor).SetCreatedAt(s.instant()).Save(ctx); err != nil {
		return err
	}
	_, err := tx.AuthAudit.Create().SetID(uuid.NewString()).SetActorID(actor).SetActorReference(actor).SetAction("discount." + action).SetTargetID(row.ID).
		SetMetadata(map[string]string{"version": strconv.Itoa(row.Version), "status": row.Status, "percent": strconv.Itoa(row.Percent)}).SetCreatedAt(s.instant()).Save(ctx)
	if err != nil {
		return err
	}
	current, err := definitionOf(row.Definition)
	if err != nil {
		return err
	}
	if !reachesAccounts(current) && !reachesAccounts(previous) {
		return nil
	}
	// Account browse keys follow live account prices immediately.
	return discounts.Reproject(ctx, tx, s.instant())
}

func (s *Store) checkPreview(id string, version int, d discounts.Definition, hash string) error {
	want, err := s.previewHash(id, version, d)
	if err != nil {
		return err
	}
	if hash != want {
		return discounts.ErrConflict
	}
	return nil
}

func (s *Store) requestHash(d discounts.Definition, activate bool) (string, error) {
	raw, err := json.Marshal(struct {
		Definition discounts.Definition
		Activate   bool
	}{d, activate})
	if err != nil {
		return "", err
	}
	return s.auth.RequestDigest("discount-create", raw), nil
}

// Create adds a draft or an active rule. Activation needs a fresh preview.
func (s *Store) Create(ctx context.Context, p *identity.Principal, in CreateInput) (out View, err error) {
	if !validID(in.RequestKey) || len(in.PreviewHash) > 128 {
		return out, discounts.ErrInvalid
	}
	d := discounts.Normalize(in.Definition)
	if issues := discounts.Validate(d, maximum(p)); len(issues) > 0 {
		return out, &discounts.Invalid{Issues: issues}
	}
	hash, err := s.requestHash(d, in.Activate)
	if err != nil {
		return out, err
	}
	err = s.auth.StaffTransaction(ctx, p, true, func(tx *ent.Tx, current *identity.Principal) error {
		if issues := discounts.Validate(d, maximum(current)); len(issues) > 0 {
			return &discounts.Invalid{Issues: issues}
		}
		old, e := tx.Discount.Query().Where(discount.CreatedByEQ(current.User.ID), discount.RequestKeyEQ(in.RequestKey)).Only(ctx)
		if e == nil {
			if old.RequestHash != hash {
				return discounts.ErrConflict
			}
			out, e = s.view(old, map[string]string{})
			return e
		}
		if !ent.IsNotFound(e) {
			return e
		}
		count, e := tx.Discount.Query().Where(discount.StatusNEQ(discounts.StatusArchived)).Count(ctx)
		if e != nil {
			return e
		}
		if count >= discounts.MaxRules {
			return &discounts.Invalid{Issues: []discounts.Issue{{Path: "name", Message: "Archive old discounts first: up to 200 can be kept."}}}
		}
		if e = checkTargets(ctx, tx.Client(), d); e != nil {
			return e
		}
		status := discounts.StatusDraft
		if in.Activate {
			if e = s.checkPreview("", 0, d, in.PreviewHash); e != nil {
				return e
			}
			status = discounts.StatusActive
		}
		data, e := document(d)
		if e != nil {
			return e
		}
		now := s.instant()
		row, e := tx.Discount.Create().SetID(uuid.NewString()).SetStatus(status).SetScope(d.Scope).SetPercent(d.Percent).SetStartsAt(d.StartsAt).SetNillableEndsAt(d.EndsAt).SetDefinition(data).
			SetRequestKey(in.RequestKey).SetRequestHash(hash).SetCreatedBy(current.User.ID).SetUpdatedBy(current.User.ID).SetCreatedAt(now).SetUpdatedAt(now).Save(ctx)
		if e != nil {
			return e
		}
		action := "created"
		if in.Activate {
			action = "activated"
		}
		if e = s.revise(ctx, tx, current.User.ID, row, action, d); e != nil {
			return e
		}
		names, e := s.names(ctx, tx.Client(), current.User.ID)
		if e != nil {
			return e
		}
		out, e = s.view(row, names)
		return e
	})
	return out, err
}

// Save replaces the definition. A rule that is active (live or scheduled)
// needs the preview of exactly this definition, so staff always see the
// prices they change. Orders already placed keep their captured price.
func (s *Store) Save(ctx context.Context, p *identity.Principal, id string, in SaveInput) (out View, err error) {
	if !validID(id) || in.Version < 1 || len(in.PreviewHash) > 128 {
		return out, discounts.ErrInvalid
	}
	d := discounts.Normalize(in.Definition)
	err = s.auth.StaffTransaction(ctx, p, true, func(tx *ent.Tx, current *identity.Principal) error {
		if issues := discounts.Validate(d, maximum(current)); len(issues) > 0 {
			return &discounts.Invalid{Issues: issues}
		}
		row, e := tx.Discount.Get(ctx, id)
		if e != nil {
			return e
		}
		if row.Version != in.Version || row.Status == discounts.StatusArchived || row.Version >= 2147483645 {
			return discounts.ErrConflict
		}
		if row.Status == discounts.StatusActive {
			if e = s.checkPreview(row.ID, row.Version, d, in.PreviewHash); e != nil {
				return e
			}
		}
		if e = checkTargets(ctx, tx.Client(), d); e != nil {
			return e
		}
		previous, e := definitionOf(row.Definition)
		if e != nil {
			return e
		}
		data, e := document(d)
		if e != nil {
			return e
		}
		update := tx.Discount.UpdateOneID(row.ID).Where(discount.VersionEQ(row.Version)).AddVersion(1).SetScope(d.Scope).SetPercent(d.Percent).SetStartsAt(d.StartsAt).SetDefinition(data).SetUpdatedBy(current.User.ID).SetUpdatedAt(s.instant())
		if d.EndsAt == nil {
			update.ClearEndsAt()
		} else {
			update.SetEndsAt(*d.EndsAt)
		}
		row, e = update.Save(ctx)
		if ent.IsNotFound(e) {
			return discounts.ErrConflict
		}
		if e != nil {
			return e
		}
		if e = s.revise(ctx, tx, current.User.ID, row, "updated", previous); e != nil {
			return e
		}
		names, e := s.names(ctx, tx.Client(), current.User.ID)
		if e != nil {
			return e
		}
		out, e = s.view(row, names)
		return e
	})
	return out, err
}

// Act changes status: activate (a draft, or start a scheduled rule now),
// pause, resume, end or archive.
func (s *Store) Act(ctx context.Context, p *identity.Principal, id, action string, in ActionInput) (out View, err error) {
	if !validID(id) || in.Version < 1 || len(in.PreviewHash) > 128 {
		return out, discounts.ErrInvalid
	}
	err = s.auth.StaffTransaction(ctx, p, true, func(tx *ent.Tx, current *identity.Principal) error {
		row, e := tx.Discount.Get(ctx, id)
		if e != nil {
			return e
		}
		if row.Version != in.Version || row.Version >= 2147483645 {
			return discounts.ErrConflict
		}
		rule, e := discounts.RuleFromRow(row)
		if e != nil {
			return e
		}
		now := s.instant()
		phase := rule.Phase(now)
		update := tx.Discount.UpdateOneID(row.ID).Where(discount.VersionEQ(row.Version)).AddVersion(1).SetUpdatedBy(current.User.ID).SetUpdatedAt(now)
		makesLive := false
		record := map[string]string{"activate": "activated", "pause": "paused", "resume": "resumed", "end": "ended", "archive": "archived"}[action]
		switch action {
		case "activate":
			switch {
			case row.Status == discounts.StatusDraft:
				update.SetStatus(discounts.StatusActive)
			case row.Status == discounts.StatusActive && phase == discounts.PhaseScheduled:
				// Start now keeps the rule and moves its start to this instant.
				rule.Definition.StartsAt = now.Truncate(time.Second)
				data, docErr := document(rule.Definition)
				if docErr != nil {
					return docErr
				}
				update.SetStartsAt(rule.Definition.StartsAt).SetDefinition(data)
				record = "started"
			default:
				return discounts.ErrConflict
			}
			makesLive = true
		case "pause":
			if row.Status != discounts.StatusActive {
				return discounts.ErrConflict
			}
			update.SetStatus(discounts.StatusPaused)
		case "resume":
			if row.Status != discounts.StatusPaused {
				return discounts.ErrConflict
			}
			update.SetStatus(discounts.StatusActive)
			makesLive = true
		case "end":
			if row.Status != discounts.StatusActive && row.Status != discounts.StatusPaused {
				return discounts.ErrConflict
			}
			update.SetStatus(discounts.StatusEnded)
		case "archive":
			if row.Status == discounts.StatusArchived || row.Status == discounts.StatusActive && phase != discounts.PhaseExpired {
				return discounts.ErrConflict
			}
			update.SetStatus(discounts.StatusArchived)
		default:
			return discounts.ErrInvalid
		}
		if makesLive {
			if rule.Definition.Percent > maximum(current) {
				return &discounts.Invalid{Issues: []discounts.Issue{{Path: "percent", Message: "Discounts above 50% need the owner."}}}
			}
			original, parseErr := discounts.RuleFromRow(row)
			if parseErr != nil {
				return parseErr
			}
			if e = s.checkPreview(row.ID, row.Version, original.Definition, in.PreviewHash); e != nil {
				return e
			}
		}
		row, e = update.Save(ctx)
		if ent.IsNotFound(e) {
			return discounts.ErrConflict
		}
		if e != nil {
			return e
		}
		if e = s.revise(ctx, tx, current.User.ID, row, record, rule.Definition); e != nil {
			return e
		}
		names, e := s.names(ctx, tx.Client(), current.User.ID)
		if e != nil {
			return e
		}
		out, e = s.view(row, names)
		return e
	})
	return out, err
}
