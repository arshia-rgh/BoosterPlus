package orders

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"slices"
	"strings"
	"time"

	"entgo.io/ent/dialect/sql"
	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/couponclaim"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/ordercontract"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/orderevent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/orderquote"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopdelivery"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/user"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/availabilityevents"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/notifications"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/orderstate"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/ownerevents"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/resaleevents"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shopevents"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/supply"
)

// Store shares Ent and identity's transactional authority. The optional clock is
// injected only by Go tests; it cannot be configured by requests.
type Store struct {
	client *ent.Client
	auth   *identity.Service
	now    func() time.Time
}

// New constructs the order service without running migrations.
func New(client *ent.Client, auth *identity.Service, now func() time.Time) *Store {
	if now == nil {
		now = time.Now
	}
	return &Store{client: client, auth: auth, now: now}
}
func (s *Store) instant() time.Time { return s.now().UTC().Truncate(time.Microsecond) }
func summary(row *ent.Order) Summary {
	return Summary{ID: row.ID, Version: row.Version, Kind: string(row.Kind), State: string(row.State), Slug: row.Slug, Service: row.Service, Package: row.PackageKey, Variant: row.VariantKey, GameName: row.GameName, CreatedAt: row.CreatedAt, UpdatedAt: row.UpdatedAt, Title: orderTitle(row)}
}
func view(ctx context.Context, client *ent.Client, row *ent.Order) (Detail, error) {
	result := Detail{Order: summary(row), CouponCode: row.CouponCode}
	if row.Kind == order.KindShop {
		work, e := client.ShopDelivery.Query().Where(shopdelivery.OrderIDEQ(row.ID)).Only(ctx)
		if e != nil && !ent.IsNotFound(e) {
			return result, e
		}
		shopOutcome(row, work, &result.Order)
		refunds, e := shopRefundOutcomes(ctx, client, []string{row.ID})
		if e != nil {
			return result, e
		}
		result.Order.ShopRefund = refunds[row.ID]
	}
	var err error
	result.Offer, err = decode[catalog.Release](row.Snapshot)
	if err != nil {
		return result, err
	}
	result.Answers, err = decode[catalog.Answers](row.Answers)
	if err != nil {
		return result, err
	}
	result.Estimate, err = decode[catalog.Estimate](row.Estimate)
	if err != nil {
		return result, err
	}
	if row.CurrentQuote != "" {
		q, readErr := client.OrderQuote.Query().Where(orderquote.IDEQ(row.CurrentQuote), orderquote.OrderIDEQ(row.ID)).Only(ctx)
		if readErr != nil {
			return result, readErr
		}
		data, readErr := decode[Commercial](q.Data)
		if readErr != nil {
			return result, readErr
		}
		result.Quote = &QuoteView{q.ID, string(q.State), data}
	}
	if row.CurrentContract != "" {
		c, readErr := client.OrderContract.Query().Where(ordercontract.IDEQ(row.CurrentContract), ordercontract.OrderIDEQ(row.ID)).Only(ctx)
		if readErr != nil {
			return result, readErr
		}
		data, readErr := decode[Commercial](c.Data)
		if readErr != nil {
			return result, readErr
		}
		result.Contract = &ContractView{c.ID, string(c.PaymentState), data}
	}
	return result, nil
}
func require(p *identity.Principal, admin bool) error {
	capability := "account"
	if admin {
		capability = "admin"
	}
	return identity.Require(p, capability)
}
func owned(ctx context.Context, client *ent.Client, p *identity.Principal, id string, admin bool) (*ent.Order, error) {
	if err := require(p, admin); err != nil {
		return nil, err
	}
	q := client.Order.Query().Where(order.IDEQ(id))
	if !admin {
		q.Where(order.UserIDEQ(p.User.ID))
	}
	return q.Only(ctx)
}

// Get never treats a customer URL as an implicit administrative capability.
func (s *Store) Get(ctx context.Context, p *identity.Principal, id string, admin bool) (Detail, error) {
	row, err := owned(ctx, s.client, p, id, admin)
	if err != nil {
		return Detail{}, err
	}
	result, err := view(ctx, s.client, row)
	if !admin {
		if err == nil {
			// The record's Messages tab shows the customer's unread count (card
			// #566), from the threads that tab opens. The count is optional: a
			// failed read leaves it out rather than failing the order.
			if counts, shared, countErr := s.unreadCounts(ctx, p.User.ID, false, false, []*ent.Order{row}); countErr == nil {
				count, inShared := counts[row.ID], shared[row.ID]
				result.Order.UnreadCount, result.Order.UnreadSharedCount = &count, &inShared
			}
		}
		return result.Customer(), err
	}
	if err == nil {
		var names map[string]personNames
		if names, err = s.staffNames(ctx, true, []*ent.Order{row}, nil); err == nil {
			result.Buyer = &Buyer{ID: row.UserID, Name: names[row.UserID].customer}
		}
	}
	return result, err
}

// Recover returns only an owned record identifier for an interrupted creation.
// A request key is not an access credential and never reveals another customer's order.
func (s *Store) Recover(ctx context.Context, p *identity.Principal, key string) (string, error) {
	id, err := uuid.Parse(key)
	if err != nil || id.String() != key {
		return "", invalid("request_key", "Use a canonical UUID request reference.")
	}
	current, err := s.auth.Recheck(ctx, p, "account")
	if err != nil {
		return "", err
	}
	row, err := s.client.Order.Query().Where(order.UserIDEQ(current.User.ID), order.RequestKeyEQ(key)).Select(order.FieldID).Only(ctx)
	if ent.IsNotFound(err) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	return row.ID, nil
}

// List returns 50 chronological summaries; private form/quote payloads stay in detail endpoints.
func (s *Store) List(ctx context.Context, p *identity.Principal, admin bool, cursor, state, search string, filters ...Filters) (Listing, error) {
	result := Listing{Orders: []Summary{}}
	if err := require(p, admin); err != nil {
		return result, err
	}
	current, authErr := s.auth.Recheck(ctx, p, map[bool]string{true: "admin", false: "account"}[admin])
	if authErr != nil {
		return result, authErr
	}
	p = current
	if len(filters) > 1 {
		return result, ErrConflict
	}
	q := s.client.Order.Query().Limit(51)
	var listing Filters
	if len(filters) == 1 {
		listing = filters[0]
		var needStaff []string
		if admin && listing.Delivery == "attention" {
			var e error
			if needStaff, e = supply.NeedStaff(ctx, s.client, s.now()); e != nil {
				return result, e
			}
		}
		if e := applyFilters(q, admin, listing, needStaff); e != nil {
			return result, e
		}
	}
	key, ascending, sortErr := listOrder(listing)
	if sortErr != nil {
		return result, sortErr
	}
	waiting := key == order.FieldStateChangedAt
	if waiting {
		q.Order(func(selector *sql.Selector) { selector.OrderExpr(sql.Expr(closedRank(selector))) })
	}
	if ascending {
		q.Order(ent.Asc(key), ent.Asc(order.FieldID))
	} else {
		q.Order(ent.Desc(key), ent.Desc(order.FieldID))
	}
	if !admin {
		q.Where(order.UserIDEQ(p.User.ID))
	}
	if state != "" {
		if err := order.StateValidator(order.State(state)); err != nil {
			return result, invalid("state", "Unknown order state.")
		}
		q.Where(order.StateEQ(order.State(state)))
	}
	if search != "" {
		if !text(search, 3, 80) {
			return result, invalid("search", "Use a search phrase of 3–80 characters.")
		}
		q.Where(order.Or(order.IDEQ(search), order.GameNameContains(search), order.SlugContains(search)))
	}
	if cursor != "" {
		if len(cursor) > 160 {
			return result, ErrConflict
		}
		raw, err := base64.RawURLEncoding.DecodeString(cursor)
		if err != nil {
			return result, ErrConflict
		}
		parts := strings.Split(string(raw), "\n")
		// A waiting cursor also carries the open (0) or closed (1) rank.
		if len(parts) != map[bool]int{true: 3, false: 2}[waiting] || waiting && parts[2] != "0" && parts[2] != "1" {
			return result, ErrConflict
		}
		at, err := time.Parse(time.RFC3339Nano, parts[0])
		if err != nil {
			return result, ErrConflict
		}
		if _, err = uuid.Parse(parts[1]); err != nil {
			return result, ErrConflict
		}
		before := sql.LT
		if ascending {
			before = sql.GT
		}
		q.Where(func(selector *sql.Selector) {
			after := sql.Or(before(selector.C(key), at), sql.And(sql.EQ(selector.C(key), at), before(selector.C(order.FieldID), parts[1])))
			if waiting {
				rank := closedRank(selector)
				after = sql.Or(sql.ExprP(rank+" > ?", parts[2]), sql.And(sql.ExprP(rank+" = ?", parts[2]), after))
			}
			selector.Where(after)
		})
	}
	q.Select(order.FieldStateChangedAt, order.FieldCurrentContract, order.FieldUserID, order.FieldID, order.FieldVersion, order.FieldKind, order.FieldState, order.FieldSlug, order.FieldService, order.FieldPackageKey, order.FieldVariantKey, order.FieldGameName, order.FieldCreatedAt, order.FieldUpdatedAt, order.FieldShopSnapshot, order.FieldAccountSnapshot)
	rows, err := q.All(ctx)
	if err != nil {
		return result, err
	}
	if len(rows) > 50 {
		last := rows[49]
		next := sortValue(last, key).Format(time.RFC3339Nano) + "\n" + last.ID
		if waiting {
			next += "\n" + rankOf(last.State)
		}
		result.Next = base64.RawURLEncoding.EncodeToString([]byte(next))
		rows = rows[:50]
	}
	if err = s.listContext(ctx, p, admin, rows, &result); err != nil {
		return Listing{}, err
	}
	if _, err = s.auth.Recheck(ctx, p, map[bool]string{true: "admin", false: "account"}[admin]); err != nil {
		return Listing{}, err
	}
	return result, nil
}
func estimateSelections(c catalog.Configuration, key string, answers catalog.Answers) catalog.Answers {
	output := catalog.Answers{}
	for _, service := range c.Services {
		if service.Key != key {
			continue
		}
		for _, field := range service.Fields {
			if field.Stage == "estimate" {
				if answer, found := answers[field.Key]; found {
					output[field.Key] = answer
				}
			}
		}
	}
	return output
}
func variantFor(release catalog.Release, service, packKey, variantKey string) (*catalog.Variant, error) {
	i := slices.IndexFunc(release.Configuration.Packages, func(p catalog.Package) bool { return p.Key == packKey && p.Service == service })
	if i < 0 {
		return nil, ErrConflict
	}
	pack := release.Configuration.Packages[i]
	j := slices.IndexFunc(pack.Variants, func(v catalog.Variant) bool { return v.Key == variantKey })
	if j < 0 {
		return nil, ErrConflict
	}
	v := pack.Variants[j]
	if v.Capacity != nil && *v.Capacity == 0 {
		return nil, ErrConflict
	}
	return &v, nil
}
func event(ctx context.Context, tx *ent.Tx, p *identity.Principal, row *ent.Order, action, message string, now time.Time) error {
	entry, err := tx.OrderEvent.Create().SetOrderID(row.ID).SetVersion(row.Version).SetAction(action).SetMessage(message).SetActorID(p.User.ID).SetActorRole(p.User.Role).SetCreatedAt(now).Save(ctx)
	if err != nil {
		return err
	}
	if p.User.ID != row.UserID {
		return notifications.Enqueue(ctx, tx, row.UserID, row.ID, entry.ID, "order_customer", now)
	}
	return nil
}

// Create snapshots a custom request or immediately creates an unpaid package contract.
func (s *Store) Create(ctx context.Context, p *identity.Principal, input CreateInput) (Detail, error) {
	requestKey, parseErr := uuid.Parse(input.RequestKey)
	if parseErr != nil {
		return Detail{}, invalid("request_key", "Use a UUID idempotency key for this request.")
	}
	input.RequestKey = requestKey.String()
	if !slices.Contains([]string{"custom", "package"}, input.Kind) || len(input.CouponCode) > 40 {
		return Detail{}, invalid("kind", "Choose a supported order type and bounded coupon code.")
	}
	if input.Kind == "custom" && (input.Package != "" || input.Variant != "" || input.ExpectedAmount != "" || input.ExpectedCouponVersion != 0) {
		return Detail{}, invalid("package", "Custom requests cannot accept a package price or payment contract.")
	}
	code, codeErr := catalog.NormalizeCouponCode(input.CouponCode)
	if codeErr != nil {
		return Detail{}, codeErr
	}
	input.CouponCode = code
	raw, err := json.Marshal(input)
	if err != nil {
		return Detail{}, err
	}
	digest := s.auth.RequestDigest("order-create", raw)
	var result Detail
	err = s.auth.AuthorizedTransaction(ctx, p, "account", false, func(tx *ent.Tx, current *identity.Principal) error {
		existing, readErr := tx.Order.Query().Where(order.UserIDEQ(current.User.ID), order.RequestKeyEQ(input.RequestKey)).Only(ctx)
		if readErr == nil {
			if existing.RequestHash != digest {
				return ErrConflict
			}
			result, readErr = view(ctx, tx.Client(), existing)
			return readErr
		}
		if !ent.IsNotFound(readErr) {
			return readErr
		}
		termsVersion, termsErr := s.auth.TermsVersion(ctx, tx.Client())
		if termsErr != nil {
			return termsErr
		}
		if !input.AcceptTerms || input.TermsVersion != termsVersion {
			return identity.ErrTerms
		}
		release, readErr := catalog.New(tx.Client(), s.auth).Published(ctx, input.Slug)
		if readErr != nil {
			return readErr
		}
		if !catalog.Available(release.Configuration, release.Paused, "boost") || release.ID != input.ReleaseID {
			return ErrConflict
		}
		var variant *catalog.Variant
		if input.Kind == "package" {
			variant, readErr = variantFor(release, input.Service, input.Package, input.Variant)
			if readErr != nil {
				return readErr
			}
		}
		validated := catalog.ValidateNewAnswers(release.Configuration, input.Service, "order", input.Answers, variant)
		if len(validated.Issues) > 0 {
			return &Invalid{validated.Issues}
		}
		now := s.instant()
		sales, readErr := discounts.Load(ctx, tx.Client(), now)
		if readErr != nil {
			return readErr
		}
		estimate := catalog.CalculateNew(release, input.Service, estimateSelections(release.Configuration, input.Service, validated.Answers), now)
		if variant == nil {
			if original, priced := estimate.SubtotalMinor(); priced {
				estimate.ApplySale(catalog.SaleOutcome(sales, release.GameID, input.Service, original, nil))
			}
			// The discount live at submission is kept for quotes sent within 30 days.
			estimate.DiscountLock = catalog.LockFor(sales, release.GameID, input.Service, now)
		}
		if variant != nil {
			estimate = catalog.Estimate{ReleaseID: release.ID, Version: release.Version, Evaluator: "fixed-package-v1", ExpiresAt: now.Add(15 * time.Minute), Outcome: "estimated", Currency: variant.Currency, AmountMinor: variant.AmountMinor, Answers: validated.Answers, Issues: []catalog.Issue{}, Lines: []catalog.PriceLine{{Key: "package", Label: variant.Name, AmountMinor: variant.AmountMinor}}}
		}
		answerData, readErr := document(validated.Answers)
		if readErr != nil {
			return readErr
		}
		snapshot, readErr := document(release)
		if readErr != nil {
			return readErr
		}
		estimateData, readErr := document(estimate)
		if readErr != nil {
			return readErr
		}
		row, readErr := tx.Order.Create().SetUserID(current.User.ID).SetGameID(release.GameID).SetGameName(release.Configuration.Name).SetSlug(input.Slug).SetService(input.Service).SetPackageKey(input.Package).SetVariantKey(input.Variant).SetKind(order.Kind(input.Kind)).SetRequestKey(input.RequestKey).SetRequestHash(digest).SetState(order.StateSubmitted).SetAnswers(answerData).SetSnapshot(snapshot).SetEstimate(estimateData).SetCouponCode(input.CouponCode).SetTermsVersion(input.TermsVersion).SetCreatedAt(now).SetStateChangedAt(now).SetUpdatedAt(now).Save(ctx)
		if readErr != nil {
			return readErr
		}
		if readErr = bindAttachments(ctx, tx, current, row, release, validated.Answers, input.RequestKey, now); readErr != nil {
			return readErr
		}
		if variant != nil {
			_, sale := catalog.VariantSale(sales, release.GameID, row.PackageKey, *variant)
			discount, total, priceErr := catalog.ContractDiscount(ctx, tx, current.User.ID, input.CouponCode, catalog.CouponOffer{Slug: row.Slug, Service: row.Service, Package: row.PackageKey, Currency: variant.Currency, SubtotalMinor: variant.AmountMinor}, now)
			if priceErr != nil {
				if !automaticReplacesUnavailableCoupon(sale, priceErr) {
					return priceErr
				}
				discount, total = nil, variant.AmountMinor
			}
			adjustment, saleTotal := saleBeatsCoupon(sale, discount, total)
			if adjustment != nil {
				discount, total = nil, saleTotal
			}
			couponVersion := 0
			if discount != nil {
				couponVersion = discount.Version
			}
			if total != input.ExpectedAmount || couponVersion != input.ExpectedCouponVersion || input.ExpectedDiscount != discounts.TokenOf(adjustedResult(sale, adjustment)) {
				return ErrConflict
			}
			data := Commercial{Currency: variant.Currency, SubtotalMinor: variant.AmountMinor, AmountMinor: total, Discount: discount, PriceAdjustment: adjustment, Lines: []catalog.PriceLine{{Key: "package", Label: variant.Name, AmountMinor: variant.AmountMinor}}, Scope: release.Configuration.Name + " / " + variant.Name, Reason: "Published fixed package", DeliveryMinHours: variant.DeliveryMinHours, DeliveryMaxHours: variant.DeliveryMaxHours, DeliveryBasis: catalog.DeliveryBasis, ExpiresAt: now.Add(48 * time.Hour), TermsVersion: input.TermsVersion}
			if discount != nil {
				data.Lines = append(data.Lines, catalog.PriceLine{Key: "coupon", Label: "Coupon " + discount.Code, AmountMinor: "-" + discount.AmountMinor})
			}
			if adjustment != nil {
				data.Lines = append(data.Lines, adjustmentLine(adjustment))
			}
			contractID, contractErr := createContract(ctx, tx, row, data, variant, now)
			if contractErr != nil {
				return contractErr
			}
			row, readErr = tx.Order.UpdateOne(row).SetState(order.StateAwaitingPayment).SetStateChangedAt(now).SetCurrentContract(contractID).Save(ctx)
			if readErr != nil {
				return readErr
			}
		}
		if readErr = event(ctx, tx, current, row, "created", "Order created.", now); readErr != nil {
			return readErr
		}
		if readErr = ownerevents.Ordered(ctx, tx, row); readErr != nil {
			return readErr
		}
		result, readErr = view(ctx, tx.Client(), row)
		return readErr
	})
	return result, err
}
func createContract(ctx context.Context, tx *ent.Tx, row *ent.Order, data Commercial, variant *catalog.Variant, now time.Time) (string, error) {
	if variant != nil && variant.Capacity != nil {
		count, err := tx.OrderContract.Query().Where(ordercontract.GameIDEQ(row.GameID), ordercontract.PackageKeyEQ(row.PackageKey), ordercontract.VariantKeyEQ(row.VariantKey), ordercontract.CapacityHeldEQ(true)).Count(ctx)
		if err != nil {
			return "", err
		}
		if count >= *variant.Capacity {
			return "", ErrConflict
		}
	}
	if data.Discount != nil {
		copyDiscount := *data.Discount
		copyDiscount.Indicative = false
		data.Discount = &copyDiscount
	}
	doc, err := document(data)
	if err != nil {
		return "", err
	}
	contract, err := tx.OrderContract.Create().SetOrderID(row.ID).SetActiveOrderID(row.ID).SetUserID(row.UserID).SetGameID(row.GameID).SetPackageKey(row.PackageKey).SetVariantKey(row.VariantKey).SetCapacityHeld(variant != nil).SetPaymentState(ordercontract.PaymentStateUnissued).SetData(doc).SetCreatedAt(now).Save(ctx)
	if err != nil {
		return "", err
	}
	if err = catalog.ClaimCoupon(ctx, tx, row.UserID, contract.ID, data.Discount); err != nil {
		return "", err
	}
	if variant != nil {
		if err = availabilityevents.Changed(ctx, tx, row.GameID); err != nil {
			return "", err
		}
	}
	return contract.ID, nil
}

// Events returns ordered timeline entries after an observed revision, with ownership checks.
func (s *Store) Events(ctx context.Context, p *identity.Principal, id string, admin bool, after int) ([]Event, error) {
	purchase, err := owned(ctx, s.client, p, id, admin)
	if err != nil {
		return nil, err
	}
	if after < 0 {
		return nil, ErrConflict
	}
	rows, err := s.client.OrderEvent.Query().Where(orderevent.OrderIDEQ(id), orderevent.VersionGT(after)).Order(ent.Asc(orderevent.FieldVersion)).Limit(50).All(ctx)
	if err != nil {
		return nil, err
	}
	changes := map[string]orderstate.Change{}
	if orderstate.Applies(purchase.Kind) && len(rows) > 0 {
		if changes, err = orderstate.History(ctx, s.client, id, rows...); err != nil {
			return nil, err
		}
	}
	aliases, err := actorAliases(ctx, s.client, rows)
	if err != nil {
		return nil, err
	}
	result := make([]Event, 0, len(rows))
	for _, row := range rows {
		action, message, role := row.Action, row.Message, row.ActorRole
		if !admin {
			action, message, role = CustomerEvent(purchase.Kind, row.Action, row.Message, row.ActorRole)
		}
		change := changes[row.ID]
		result = append(result, Event{ID: row.ID, Version: row.Version, Action: action, Message: message, ActorRole: role, ActorKind: orderstate.Kind(role), ActorLabel: orderstate.Label(role, aliases[row.ActorID], admin), FromState: change.From, ToState: change.To, CreatedAt: row.CreatedAt})
	}
	return result, nil
}

// CustomerEvent is what a customer is shown for a stored order event, on the
// order page and in the privacy export alike (card #1080). Staff see the
// stored event unchanged.
func CustomerEvent(kind order.Kind, action, message, role string) (string, string, string) {
	if kind == order.KindShop {
		switch action {
		case "approve_completion":
			message, role = "Your delivery is complete.", "system"
		case "supplier_staff_claim_manual", "shop_delivery_claim", "shop_delivery_take_over", "shop_delivery_submit", "shop_delivery_resume", "shop_delivery_return":
			action, message, role = "shop_delivery_processing", "Your delivery is processing. You don’t need to pay or order again.", "system"
		}
	}
	if role == "system" && action == "supplier_delivery_review" {
		// Older releases wrote terminal supplier wording into the immutable
		// audit event. Preserve that staff evidence while presenting the
		// current pending-review meaning to the customer.
		message = "Your payment is confirmed. Our team is reviewing a delivery delay. You do not need to pay or order again."
	}
	return action, message, role
}

func actorAliases(ctx context.Context, client *ent.Client, rows []*ent.OrderEvent) (map[string]string, error) {
	ids := []string{}
	for _, row := range rows {
		if row.ActorID != "" && orderstate.Kind(row.ActorRole) != "customer" && !slices.Contains(ids, row.ActorID) {
			ids = append(ids, row.ActorID)
		}
	}
	aliases := map[string]string{}
	if len(ids) == 0 {
		return aliases, nil
	}
	actors, err := client.User.Query().Where(user.IDIn(ids...)).Select(user.FieldID, user.FieldStaffAlias).All(ctx)
	if err != nil {
		return nil, err
	}
	for _, actor := range actors {
		aliases[actor.ID] = actor.StaffAlias
	}
	return aliases, nil
}

func retireUnissued(ctx context.Context, tx *ent.Tx, row *ent.Order, now time.Time) error {
	if row.CurrentContract == "" {
		return nil
	}
	count, err := tx.OrderContract.Update().Where(ordercontract.IDEQ(row.CurrentContract), ordercontract.OrderIDEQ(row.ID), ordercontract.PaymentStateEQ(ordercontract.PaymentStateUnissued)).SetPaymentState(ordercontract.PaymentStateRetired).ClearActiveOrderID().SetCapacityHeld(false).Save(ctx)
	if err != nil {
		return err
	}
	if count != 1 {
		return ErrConflict
	}
	_, err = tx.CouponClaim.Update().Where(couponclaim.ContractIDEQ(row.CurrentContract), couponclaim.StateEQ(couponclaim.StateHeld)).SetState(couponclaim.StateReleased).Save(ctx)
	if err != nil {
		return err
	}
	if err = resaleevents.ReleaseUnpaid(ctx, tx, row, now); err != nil {
		return err
	}
	if err = shopevents.ReleaseUnpaid(ctx, tx, row, now); err != nil {
		return err
	}
	return availabilityevents.Changed(ctx, tx, row.GameID)
}
