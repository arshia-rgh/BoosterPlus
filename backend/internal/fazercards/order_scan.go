package fazercards

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"time"
)

// OrderListInterval is a conservative caller scheduling interval. The durable
// worker must reserve this account-wide, across all attempts and instances,
// before each page read (not one limiter per order). Honor longer Retry-After.
// The adapter never loops, sleeps, automatically retries or creates a purchase.
const OrderListInterval = 1500 * time.Millisecond

const maxOrderScanRows = 10000

// OrderScanCursor belongs in private persisted job state. It binds pagination
// to the enrolled merchant and exact reference; it is never a public cursor.
// No cursor, absent result or expiry authorizes a replacement purchase.
// Two independent digest lists detect reused IDs and overlapping pages without
// retaining other orders' contents; 10,000 rows bound serialized state to ~1.3MB.
type OrderScanCursor struct {
	Version            int      `json:"version"`
	AccountPin         string   `json:"account_pin"`
	KeyDigest          string   `json:"key_digest"`
	Page               int      `json:"page"`
	Limit              int      `json:"limit"`
	PreviousPageDigest string   `json:"previous_page_digest,omitempty"`
	ObservedTotal      *int     `json:"observed_total,omitempty"`
	CandidateID        string   `json:"candidate_id,omitempty"`
	CandidatePublicID  string   `json:"candidate_public_id,omitempty"`
	SeenIDs            []string `json:"seen_ids,omitempty"`
	SeenPublicIDs      []string `json:"seen_public_ids,omitempty"`
}

// OrderSearchState distinguishes a candidate match from a partial history scan
// and an exhausted scan. NotObserved is not evidence of no charge or delivery:
// paginated history is not a consistent snapshot and new orders may appear late.
type OrderSearchState string

// Search outcomes describe observation only, never permission to purchase again.
const (
	OrderSearchFound       OrderSearchState = "found"
	OrderSearchIncomplete  OrderSearchState = "incomplete"
	OrderSearchNotObserved OrderSearchState = "not_observed"
)

// OrderMatch locates a unique observed reference, not a verified purchase. It
// deliberately carries no status, recipient, amount or delivery information.
type OrderMatch struct {
	ID       string
	PublicID string
}

// OrderSearchPage returns a match only after all history pages were checked. A
// caller must fetch its full Order and verify every expected field before using
// its status. The supplier offers no transactional history snapshot guarantee.
type OrderSearchPage struct {
	State OrderSearchState
	Match *OrderMatch
	Next  *OrderScanCursor
}

func keyDigest(key string) string {
	value := sha256.Sum256([]byte(key))
	return hex.EncodeToString(value[:])
}

// NewOrderScan creates bounded resumable read state without making a request.
func (c *Client) NewOrderScan(key string, limit int) (OrderScanCursor, error) {
	if !orderKey(key) || limit < 1 || limit > 100 || len(c.accountPin) != 64 {
		return OrderScanCursor{}, ErrInvalid
	}
	return OrderScanCursor{Version: 1, AccountPin: c.accountPin, KeyDigest: keyDigest(key), Page: 1, Limit: limit}, nil
}

func (c *Client) validOrderCursor(key string, cursor OrderScanCursor) bool {
	if !orderKey(key) || cursor.Version != 1 || cursor.AccountPin != c.accountPin || len(c.accountPin) != 64 || cursor.KeyDigest != keyDigest(key) || cursor.Page < 1 || cursor.Page > 10000 || cursor.Limit < 1 || cursor.Limit > 100 {
		return false
	}
	if len(cursor.SeenIDs) != (cursor.Page-1)*cursor.Limit || len(cursor.SeenPublicIDs) != len(cursor.SeenIDs) || len(cursor.SeenIDs) > maxOrderScanRows {
		return false
	}
	if !uniqueOrderDigests(cursor.SeenIDs) || !uniqueOrderDigests(cursor.SeenPublicIDs) {
		return false
	}
	if cursor.Page == 1 {
		return cursor.PreviousPageDigest == "" && cursor.ObservedTotal == nil && cursor.CandidateID == "" && cursor.CandidatePublicID == ""
	}
	if cursor.ObservedTotal == nil || *cursor.ObservedTotal <= len(cursor.SeenIDs) || *cursor.ObservedTotal > 1000000 {
		return false
	}
	if (cursor.CandidateID == "") != (cursor.CandidatePublicID == "") {
		return false
	}
	if cursor.CandidateID != "" && (!sourceID(cursor.CandidateID) || !publicOrderID(cursor.CandidatePublicID)) {
		return false
	}
	if cursor.CandidateID != "" && (!hasOrderDigest(cursor.SeenIDs, keyDigest(cursor.CandidateID)) || !hasOrderDigest(cursor.SeenPublicIDs, keyDigest(cursor.CandidatePublicID))) {
		return false
	}
	digest, err := hex.DecodeString(cursor.PreviousPageDigest)
	return err == nil && len(digest) == sha256.Size && hex.EncodeToString(digest) == cursor.PreviousPageDigest
}

func uniqueOrderDigests(values []string) bool {
	seen := make(map[string]bool, len(values))
	for _, value := range values {
		digest, err := hex.DecodeString(value)
		if err != nil || len(digest) != sha256.Size || hex.EncodeToString(digest) != value || seen[value] {
			return false
		}
		seen[value] = true
	}
	return true
}

func hasOrderDigest(values []string, wanted string) bool {
	for _, value := range values {
		if value == wanted {
			return true
		}
	}
	return false
}

// FindOrderPage makes one history request. Persist Next atomically with job
// progress and the shared rate-limit reservation. Errors leave the input cursor
// unchanged. Reaching the page budget remains incomplete, never "not created".
func (c *Client) FindOrderPage(ctx context.Context, key string, cursor OrderScanCursor) (OrderSearchPage, error) {
	if !c.validOrderCursor(key, cursor) {
		return OrderSearchPage{}, ErrInvalid
	}
	if len(cursor.SeenIDs) >= maxOrderScanRows {
		return OrderSearchPage{State: OrderSearchIncomplete}, nil
	}
	page, err := c.orderPage(ctx, cursor.Page, cursor.Limit)
	if err != nil {
		return OrderSearchPage{}, err
	}
	if cursor.ObservedTotal != nil && *cursor.ObservedTotal != *page.Total {
		return OrderSearchPage{}, ErrEvidence
	}
	if len(cursor.SeenIDs)+len(page.Items) > maxOrderScanRows {
		return OrderSearchPage{State: OrderSearchIncomplete}, nil
	}
	seenID, seenPublic := map[string]bool{}, map[string]bool{}
	for _, digest := range cursor.SeenIDs {
		seenID[digest] = true
	}
	for _, digest := range cursor.SeenPublicIDs {
		seenPublic[digest] = true
	}
	ids := make([]string, 0, len(page.Items))
	next := cursor
	next.ObservedTotal = page.Total
	next.SeenIDs = append([]string(nil), cursor.SeenIDs...)
	next.SeenPublicIDs = append([]string(nil), cursor.SeenPublicIDs...)
	for _, raw := range page.Items {
		ref, id, returnedKey, decodeErr := decodeOrderReference(raw)
		idDigest, publicDigest := keyDigest(id), keyDigest(ref.PublicID)
		if decodeErr != nil || seenID[idDigest] || seenPublic[publicDigest] {
			return OrderSearchPage{}, ErrEvidence
		}
		seenID[idDigest], seenPublic[publicDigest] = true, true
		next.SeenIDs = append(next.SeenIDs, idDigest)
		next.SeenPublicIDs = append(next.SeenPublicIDs, publicDigest)
		ids = append(ids, ref.PublicID)
		if returnedKey == key {
			// Even the same order recurring on another page shows that offsets
			// overlapped. It may have displaced an unseen duplicate reference.
			if next.CandidateID != "" {
				return OrderSearchPage{}, ErrEvidence
			}
			next.CandidateID, next.CandidatePublicID = id, ref.PublicID
		}
	}
	encoded, err := json.Marshal(ids)
	if err != nil {
		return OrderSearchPage{}, ErrEvidence
	}
	digest := keyDigest(string(encoded))
	if len(ids) > 0 && digest == cursor.PreviousPageDigest {
		return OrderSearchPage{}, ErrEvidence
	}
	if cursor.Page*cursor.Limit >= *page.Total {
		if next.CandidateID != "" {
			return OrderSearchPage{State: OrderSearchFound, Match: &OrderMatch{ID: next.CandidateID, PublicID: next.CandidatePublicID}}, nil
		}
		return OrderSearchPage{State: OrderSearchNotObserved}, nil
	}
	if len(next.SeenIDs) >= maxOrderScanRows {
		return OrderSearchPage{State: OrderSearchIncomplete}, nil
	}
	next.Page++
	next.PreviousPageDigest = digest
	return OrderSearchPage{State: OrderSearchIncomplete, Next: &next}, nil
}
