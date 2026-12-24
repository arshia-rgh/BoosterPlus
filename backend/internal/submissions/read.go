package submissions

import (
	"context"
	"encoding/base64"
	"strings"
	"time"

	"entgo.io/ent/dialect/sql"
	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountlisting"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountsubmission"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/predicate"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/selleroffer"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/submissionevent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

// Listing uses stable chronological pagination and omits private evidence.
type Listing struct {
	Items []Summary `json:"items"`
	Next  string    `json:"next"`
}

// stageFilter selects a seller's sales by where they stand. Every sale that has
// not ended is in exactly one stage.
func stageFilter(stage string) (predicate.AccountSubmission, bool) {
	// An expired proposal still waits here until staff send or withdraw one.
	proposal := func(q *sql.Selector) {
		t := sql.Table(selleroffer.Table)
		q.Where(sql.In(q.C(accountsubmission.FieldID), sql.Select(t.C(selleroffer.FieldActiveSubmissionID)).From(t).Where(sql.And(sql.NotNull(t.C(selleroffer.FieldActiveSubmissionID)), sql.EQ(t.C(selleroffer.FieldState), "offered")))))
	}
	sold := func(q *sql.Selector) {
		t := sql.Table(accountlisting.Table)
		q.Where(sql.In(q.C(accountsubmission.FieldID), sql.Select(t.C(accountlisting.FieldSubmissionID)).From(t).Where(sql.And(sql.NotNull(t.C(accountlisting.FieldSubmissionID)), sql.EQ(t.C(accountlisting.FieldState), "sold")))))
	}
	approved := accountsubmission.StateEQ(accountsubmission.StateApprovedPendingTerms)
	accepted := accountsubmission.StateEQ(accountsubmission.StateAccepted)
	switch stage {
	case "draft":
		return accountsubmission.StateEQ(accountsubmission.StateDraft), true
	case "review":
		return accountsubmission.Or(
			accountsubmission.StateIn(accountsubmission.StateSubmitted, accountsubmission.StateNeedsInformation),
			accountsubmission.And(approved, accountsubmission.Not(proposal)),
		), true
	case "proposal":
		return accountsubmission.And(approved, proposal), true
	case "listed":
		return accountsubmission.And(accepted, accountsubmission.Not(sold)), true
	case "sold":
		return accountsubmission.And(accepted, sold), true
	}
	return nil, false
}

// List scopes customer histories at the SQL boundary; only admins can search the review queue.
func (s *Store) List(ctx context.Context, p *identity.Principal, admin bool, cursor, state, customer, stage string) (Listing, error) {
	result := Listing{Items: []Summary{}}
	inStage, known := stageFilter(stage)
	if stage != "" && (admin || !known) {
		return result, ErrInvalid
	}
	if state != "" && accountsubmission.StateValidator(accountsubmission.State(state)) != nil {
		return result, ErrInvalid
	}
	// The staff customer profile (#527) lists one seller's submissions.
	if customer != "" {
		if id, err := uuid.Parse(customer); !admin || err != nil || id.String() != customer {
			return result, ErrInvalid
		}
	}
	if len(cursor) > 160 {
		return result, ErrInvalid
	}
	err := s.auth.AuthorizedTransaction(ctx, p, capability(admin), false, func(tx *ent.Tx, current *identity.Principal) error {
		result = Listing{Items: []Summary{}}
		q := tx.AccountSubmission.Query().Order(ent.Desc(accountsubmission.FieldCreatedAt), ent.Desc(accountsubmission.FieldID)).Limit(51)
		if !admin {
			q.Where(accountsubmission.UserIDEQ(current.User.ID))
		}
		if state != "" {
			q.Where(accountsubmission.StateEQ(accountsubmission.State(state)))
		}
		if stage != "" {
			q.Where(inStage)
		}
		if customer != "" {
			q.Where(accountsubmission.UserIDEQ(customer))
		}
		if cursor != "" {
			raw, err := base64.RawURLEncoding.DecodeString(cursor)
			if err != nil {
				return ErrInvalid
			}
			parts := strings.Split(string(raw), "\n")
			if len(parts) != 2 {
				return ErrInvalid
			}
			at, err := time.Parse(time.RFC3339Nano, parts[0])
			if err != nil {
				return ErrInvalid
			}
			if _, err = uuid.Parse(parts[1]); err != nil {
				return ErrInvalid
			}
			q.Where(accountsubmission.Or(accountsubmission.CreatedAtLT(at), accountsubmission.And(accountsubmission.CreatedAtEQ(at), accountsubmission.IDLT(parts[1]))))
		}
		rows, err := q.All(ctx)
		if err != nil {
			return err
		}
		if len(rows) > 50 {
			last := rows[49]
			result.Next = base64.RawURLEncoding.EncodeToString([]byte(last.CreatedAt.Format(time.RFC3339Nano) + "\n" + last.ID))
			rows = rows[:50]
		}
		for _, row := range rows {
			result.Items = append(result.Items, summary(row))
		}
		if admin {
			return nil
		}
		return s.addProgress(ctx, tx, result.Items)
	})
	return result, err
}

// addProgress tells the seller's own list whether a proposal waits and what the
// listing is doing; amounts, private drafts and buyers stay out of it.
func (s *Store) addProgress(ctx context.Context, tx *ent.Tx, items []Summary) error {
	at := make(map[string]int, len(items))
	ids := make([]string, len(items))
	for i, item := range items {
		at[item.ID], ids[i] = i, item.ID
	}
	offers, err := tx.SellerOffer.Query().Where(selleroffer.ActiveSubmissionIDIn(ids...), selleroffer.StateEQ("offered")).All(ctx)
	if err != nil {
		return err
	}
	for _, offer := range offers {
		state := "offered"
		if !offer.ExpiresAt.After(s.now()) {
			state = "expired"
		}
		items[at[offer.SubmissionID]].OfferState = state
	}
	listings, err := tx.AccountListing.Query().Where(accountlisting.SubmissionIDIn(ids...)).All(ctx)
	if err != nil {
		return err
	}
	published := []string{}
	for _, listing := range listings {
		if listing.State == "published" {
			published = append(published, listing.GameID)
		}
	}
	closed, err := catalog.ClosedGames(ctx, tx.Client(), published, "accounts")
	if err != nil {
		return err
	}
	for _, listing := range listings {
		if listing.SubmissionID == nil {
			continue
		}
		state := listing.State
		if state == "published" && closed[listing.GameID] {
			state = "unavailable" // as the sale's own page says
		}
		items[at[*listing.SubmissionID]].ListingState = state
	}
	return nil
}

// Event is private lifecycle history with roles rather than personal actor identities.
type Event struct {
	Version   int       `json:"version"`
	Action    string    `json:"action"`
	State     string    `json:"state"`
	Message   string    `json:"message"`
	ActorRole string    `json:"actor_role"`
	CreatedAt time.Time `json:"created_at"`
}

// Events supports bounded forward backfill, without embedding evidence in notification payloads.
func (s *Store) Events(ctx context.Context, p *identity.Principal, id string, admin bool, after int) ([]Event, error) {
	if after < 0 || after >= 2147483647 {
		return nil, ErrInvalid
	}
	result := []Event{}
	err := s.auth.AuthorizedTransaction(ctx, p, capability(admin), false, func(tx *ent.Tx, current *identity.Principal) error {
		if _, err := owned(ctx, tx.Client(), current, id, admin); err != nil {
			return err
		}
		rows, err := tx.SubmissionEvent.Query().Where(submissionevent.SubmissionIDEQ(id), submissionevent.VersionGT(after)).Order(ent.Asc(submissionevent.FieldVersion)).Limit(50).All(ctx)
		if err != nil {
			return err
		}
		result = []Event{}
		for _, row := range rows {
			result = append(result, Event{row.Version, row.Action, row.State, row.Message, row.ActorRole, row.CreatedAt})
		}
		return nil
	})
	return result, err
}
