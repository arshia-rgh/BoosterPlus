package walletledger

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"math"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
)

// Balance separates withdrawable cash, withdrawal holds and restricted credit.
type Balance struct {
	Cash    int64
	Held    int64
	Promo   int64
	Version int64
	Frozen  bool
}

// Metadata records immutable actor and source context. Internal reasons and
// actor identifiers must be omitted from customer and booster projections.
type Metadata struct {
	ActorID string
	Reason  string
	Context map[string]string
}

type movement struct {
	user, kind, reference, order string
	cash, held, promo            int64
	at                           time.Time
	metadata                     Metadata
	sources                      []Source
	// whilePaused marks the two staff actions allowed to take money out of a
	// paused wallet (card #17): TakeBack and CompletePausedHold.
	whilePaused bool
}

// ReadBalance reads the canonical balances; it never reconstructs them from a page.
func ReadBalance(ctx context.Context, db DB, user string) (Balance, error) {
	out := Balance{Version: 1}
	err := One(ctx, db, "SELECT available_minor,held_minor,promo_minor,version,frozen FROM wallets WHERE user_id=?", []any{user}, &out.Cash, &out.Held, &out.Promo, &out.Version, &out.Frozen)
	if errors.Is(err, sql.ErrNoRows) {
		err = nil
	}
	return out, err
}

// Lock serializes every money change for this exact portal identity.
func Lock(ctx context.Context, tx *ent.Tx, user string) (Balance, error) {
	if user == "" {
		return Balance{}, ErrInvalid
	}
	if _, err := tx.ExecContext(ctx, "INSERT INTO wallets(user_id) VALUES (?) ON DUPLICATE KEY UPDATE user_id=VALUES(user_id)", user); err != nil {
		return Balance{}, err
	}
	var out Balance
	err := One(ctx, tx, "SELECT available_minor,held_minor,promo_minor,version,frozen FROM wallets WHERE user_id=? FOR UPDATE", []any{user}, &out.Cash, &out.Held, &out.Promo, &out.Version, &out.Frozen)
	return out, err
}

// CreditRecorded adds cash and immutable attribution within the caller's transaction.
func CreditRecorded(ctx context.Context, tx *ent.Tx, user, kind, reference, amount string, metadata Metadata, at time.Time) error {
	n, err := Cents(amount)
	if err != nil {
		return err
	}
	_, err = postMovement(ctx, tx, movement{user: user, kind: kind, reference: reference, cash: n, metadata: metadata, at: at})
	return err
}

func changedBalance(balance, delta int64) (int64, error) {
	if balance < 0 || delta == math.MinInt64 || delta > 0 && balance > math.MaxInt64-delta {
		return 0, ErrConflict
	}
	if delta < 0 && balance < -delta {
		return 0, ErrInsufficient
	}
	return balance + delta, nil
}

func priorMovement(ctx context.Context, tx *ent.Tx, m movement) (string, error) {
	var id, user, order string
	var cash, held, promo int64
	err := One(ctx, tx, "SELECT id,user_id,order_id,available_delta,held_delta,promo_delta FROM wallet_entries WHERE kind=? AND reference_id=?", []any{m.kind, m.reference}, &id, &user, &order, &cash, &held, &promo)
	if err != nil {
		return "", err
	}
	if user != m.user || order != m.order || cash != m.cash || held != m.held || promo != m.promo {
		return "", ErrConflict
	}
	return id, nil
}

func postMovement(ctx context.Context, tx *ent.Tx, m movement) (string, error) {
	if m.user == "" || m.kind == "" || m.reference == "" || m.promo != 0 && len(m.sources) == 0 {
		return "", ErrInvalid
	}
	balance, err := Lock(ctx, tx, m.user)
	if err != nil {
		return "", err
	}
	prior, err := priorMovement(ctx, tx, m)
	if err == nil {
		return prior, verifySources(ctx, tx, prior, m.sources)
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return "", err
	}
	if balance.Frozen && !m.whilePaused && (m.cash < 0 || m.promo < 0 || m.cash+m.held < 0) {
		return "", ErrFrozen
	}
	cash, e1 := changedBalance(balance.Cash, m.cash)
	held, e2 := changedBalance(balance.Held, m.held)
	promo, e3 := changedBalance(balance.Promo, m.promo)
	if err = errors.Join(e1, e2, e3); err != nil {
		return "", err
	}
	if balance.Version == math.MaxInt64 {
		return "", ErrConflict
	}
	contextData, err := json.Marshal(m.metadata.Context)
	if err != nil {
		return "", err
	}
	id := uuid.NewString()
	_, err = tx.ExecContext(ctx, "INSERT INTO wallet_entries(id,user_id,kind,reference_id,order_id,available_delta,held_delta,promo_delta,sequence,cash_after_minor,held_after_minor,promo_after_minor,actor_id,reason,source_context,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,NULLIF(?,''),NULLIF(?,''),?,?)", id, m.user, m.kind, m.reference, m.order, m.cash, m.held, m.promo, balance.Version+1, cash, held, promo, m.metadata.ActorID, m.metadata.Reason, contextData, m.at)
	if err != nil {
		return "", err
	}
	if err = applySources(ctx, tx, id, m); err != nil {
		return "", err
	}
	_, err = tx.ExecContext(ctx, "UPDATE wallets SET available_minor=?,held_minor=?,promo_minor=?,version=version+1 WHERE user_id=?", cash, held, promo, m.user)
	return id, err
}
