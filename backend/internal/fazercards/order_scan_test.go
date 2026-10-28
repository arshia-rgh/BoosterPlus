package fazercards

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func listFixture(t *testing.T, items []any, total, page, limit int) string {
	t.Helper()
	return jsonFixture(t, map[string]any{"ok": true, "items": items, "total": total, "page": page, "limit": limit})
}

func cursorHistory(cursor *OrderScanCursor) {
	cursor.SeenIDs = nil
	cursor.SeenPublicIDs = nil
	for index := 0; index < (cursor.Page-1)*cursor.Limit; index++ {
		cursor.SeenIDs = append(cursor.SeenIDs, keyDigest("history-id-"+strconv.Itoa(index)))
		cursor.SeenPublicIDs = append(cursor.SeenPublicIDs, keyDigest("ord-"+strconv.Itoa(100000+index)))
	}
	if cursor.CandidateID != "" && len(cursor.SeenIDs) > 0 {
		cursor.SeenIDs[0] = keyDigest(cursor.CandidateID)
		cursor.SeenPublicIDs[0] = keyDigest(cursor.CandidatePublicID)
	}
}

func TestOrderSearchResumesOneBoundedPageWithoutInventingKeyLookup(t *testing.T) {
	var calls atomic.Int32
	client := fixtureClient(t, func(w http.ResponseWriter, r *http.Request) {
		calls.Add(1)
		if r.URL.Path != "/api/v2/orders" || len(r.URL.Query()) != 2 || r.URL.Query().Get("limit") != "1" || strings.Contains(r.URL.String(), fixtureOrderKey) {
			t.Error("invented lookup endpoint or leaked reference")
		}
		switch r.URL.Query().Get("page") {
		case "1":
			reply(t, w, listFixture(t, []any{map[string]any{"id": 1, "public_id": "ord-1", "idempotency_key": nil}}, 3, 1, 1))
		case "2":
			reply(t, w, listFixture(t, []any{map[string]any{"id": 2, "public_id": "ord-2", "idempotency_key": "unrelated", "type": "gamekey"}}, 3, 2, 1))
		case "3":
			reply(t, w, listFixture(t, []any{orderFixture()}, 3, 3, 1))
		default:
			t.Error("unbounded request")
		}
	})
	cursor, err := client.NewOrderScan(fixtureOrderKey, 1)
	if err != nil {
		t.Fatal(err)
	}
	for step := 1; step <= 3; step++ {
		result, readErr := client.FindOrderPage(t.Context(), fixtureOrderKey, cursor)
		if readErr != nil || calls.Load() != int32(step) {
			t.Fatal("unexpected retry or evidence error", readErr)
		}
		if step < 3 {
			if result.State != OrderSearchIncomplete || result.Next == nil || result.Next.Page != step+1 || result.Match != nil {
				t.Fatal("lost continuation")
			}
			// Cursor state survives ordinary private JSON persistence.
			if json.Unmarshal([]byte(jsonFixture(t, result.Next)), &cursor) != nil {
				t.Fatal("cursor is not durable")
			}
		} else if result.State != OrderSearchFound || result.Match == nil || result.Match.PublicID != "ord-123" || result.Next != nil {
			t.Fatal("exact candidate not found")
		}
	}
	if OrderListInterval < 1200*time.Millisecond {
		t.Fatal("caller interval exceeds supplier list budget")
	}
}

func TestOrderSearchEmptyHistoryNeverAuthorizesAReplacement(t *testing.T) {
	client := fixtureClient(t, func(w http.ResponseWriter, _ *http.Request) { reply(t, w, listFixture(t, []any{}, 0, 1, 50)) })
	cursor, err := client.NewOrderScan(fixtureOrderKey, 50)
	if err != nil {
		t.Fatal(err)
	}
	result, err := client.FindOrderPage(t.Context(), fixtureOrderKey, cursor)
	if err != nil || result.State != OrderSearchNotObserved || result.Match != nil || result.Next != nil {
		t.Fatal(err)
	}
}

func TestOrderSearchRejectsCursorTransferAndDoesNotAdvanceOnRateLimit(t *testing.T) {
	var calls atomic.Int32
	client := fixtureClient(t, func(w http.ResponseWriter, _ *http.Request) {
		calls.Add(1)
		w.Header().Set("Retry-After", "17")
		w.WriteHeader(http.StatusTooManyRequests)
		reply(t, w, `{"ok":false,"error":"private"}`)
	})
	cursor, err := client.NewOrderScan(fixtureOrderKey, 50)
	if err != nil {
		t.Fatal(err)
	}
	for _, change := range []func(*OrderScanCursor){
		func(v *OrderScanCursor) { v.AccountPin = strings.Repeat("a", 64) },
		func(v *OrderScanCursor) { v.KeyDigest = keyDigest("other-attempt") },
		func(v *OrderScanCursor) { v.Page = 0 },
		func(v *OrderScanCursor) { v.Page = 10001 },
		func(v *OrderScanCursor) { v.Page = 2 },
		func(v *OrderScanCursor) { v.Limit = 101 },
		func(v *OrderScanCursor) { v.Version = 2 },
	} {
		wrong := cursor
		change(&wrong)
		if _, err = client.FindOrderPage(t.Context(), fixtureOrderKey, wrong); !errors.Is(err, ErrInvalid) {
			t.Fatal("accepted transferred or malformed cursor", err)
		}
	}
	if calls.Load() != 0 {
		t.Fatal("invalid cursor reached provider")
	}
	result, err := client.FindOrderPage(t.Context(), fixtureOrderKey, cursor)
	var failure *ReadError
	if !errors.As(err, &failure) || failure.RetryAfter != 17*time.Second || result.Next != nil || cursor.Page != 1 || calls.Load() != 1 {
		t.Fatal("retried rate limit or advanced state", err)
	}
}

func TestOrderSearchRejectsDuplicateReferencesAndAmbiguousPagination(t *testing.T) {
	for name, body := range map[string]string{
		"same order twice": listFixture(t, []any{orderFixture(), orderFixture()}, 2, 1, 50),
		"same key twice": func() string {
			second := orderFixture()
			second["id"] = "2"
			second["public_id"] = "ord-2"
			return listFixture(t, []any{orderFixture(), second}, 2, 1, 50)
		}(),
		"missing item":               listFixture(t, []any{}, 1, 1, 50),
		"wrong page":                 listFixture(t, []any{}, 0, 2, 50),
		"wrong limit":                listFixture(t, []any{}, 0, 1, 100),
		"null items":                 `{"ok":true,"items":null,"total":0,"page":1,"limit":50}`,
		"missing total":              `{"ok":true,"items":[],"page":1,"limit":50}`,
		"duplicate key member":       `{"ok":true,"items":[{"id":"1","public_id":"ord-1","idempotency_key":"one","IDEMPOTENCY_KEY":"two"}],"total":1,"page":1,"limit":50}`,
		"missing reference property": listFixture(t, []any{map[string]any{"id": 1, "public_id": "ord-1"}}, 1, 1, 50),
	} {
		t.Run(name, func(t *testing.T) {
			client := fixtureClient(t, func(w http.ResponseWriter, _ *http.Request) { reply(t, w, body) })
			cursor, err := client.NewOrderScan(fixtureOrderKey, 50)
			if err != nil {
				t.Fatal(err)
			}
			if _, err = client.FindOrderPage(t.Context(), fixtureOrderKey, cursor); !errors.Is(err, ErrEvidence) {
				t.Fatal("accepted invalid page", err)
			}
		})
	}
}

func TestOrderSearchDetectsRepeatedPagesAndBoundsHistory(t *testing.T) {
	client := fixtureClient(t, func(w http.ResponseWriter, r *http.Request) {
		page, err := strconv.Atoi(r.URL.Query().Get("page"))
		if err != nil {
			t.Error(err)
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		reply(t, w, listFixture(t, []any{map[string]any{"id": 1, "public_id": "ord-1", "idempotency_key": nil}}, 1000000, page, 1))
	})
	cursor, err := client.NewOrderScan(fixtureOrderKey, 1)
	if err != nil {
		t.Fatal(err)
	}
	first, err := client.FindOrderPage(t.Context(), fixtureOrderKey, cursor)
	if err != nil || first.Next == nil {
		t.Fatal(err)
	}
	if _, err = client.FindOrderPage(t.Context(), fixtureOrderKey, *first.Next); !errors.Is(err, ErrEvidence) {
		t.Fatal("repeated page ignored", err)
	}
	cursor.Page = 10000
	cursor.PreviousPageDigest = keyDigest("a different preceding page")
	total := 1000000
	cursor.ObservedTotal = &total
	cursorHistory(&cursor)
	last, err := client.FindOrderPage(t.Context(), fixtureOrderKey, cursor)
	if err != nil || last.State != OrderSearchIncomplete || last.Next != nil || last.Match != nil {
		t.Fatal("budget interpreted as absence", err)
	}
}

func TestOrderSearchFinishesHistoryBeforeQualifyingEarlyCandidate(t *testing.T) {
	for _, duplicate := range []bool{false, true} {
		client := fixtureClient(t, func(w http.ResponseWriter, r *http.Request) {
			page, err := strconv.Atoi(r.URL.Query().Get("page"))
			if err != nil {
				t.Error(err)
				w.WriteHeader(http.StatusBadRequest)
				return
			}
			item := map[string]any{"id": 2, "public_id": "ord-2", "idempotency_key": "other-attempt"}
			if page == 1 {
				item = orderFixture()
			}
			if page == 2 && duplicate {
				item["idempotency_key"] = fixtureOrderKey
			}
			reply(t, w, listFixture(t, []any{item}, 2, page, 1))
		})
		cursor, err := client.NewOrderScan(fixtureOrderKey, 1)
		if err != nil {
			t.Fatal(err)
		}
		first, err := client.FindOrderPage(t.Context(), fixtureOrderKey, cursor)
		if err != nil || first.State != OrderSearchIncomplete || first.Match != nil || first.Next == nil || first.Next.CandidatePublicID != "ord-123" {
			t.Fatal("first match ended scan", err)
		}
		persisted := jsonFixture(t, first.Next)
		if strings.Contains(persisted, "synthetic-player") || strings.Contains(persisted, "1.23456789") || strings.Contains(persisted, "completed") {
			t.Fatal("cursor contains recipient, charge or fulfillment evidence")
		}
		last, err := client.FindOrderPage(t.Context(), fixtureOrderKey, *first.Next)
		if duplicate {
			if !errors.Is(err, ErrEvidence) || last.Match != nil {
				t.Fatal("same-key duplicate on another page accepted", err)
			}
		} else if err != nil || last.State != OrderSearchFound || last.Match == nil || last.Match.ID != "9007199254740993" || last.Match.PublicID != "ord-123" {
			t.Fatal("unique match not returned after complete scan", err)
		}
	}
}

func TestOrderSearchDoesNotQualifyCandidateAtBudgetCancellationOrChangedHistory(t *testing.T) {
	client := fixtureClient(t, func(w http.ResponseWriter, r *http.Request) {
		page, err := strconv.Atoi(r.URL.Query().Get("page"))
		if err != nil {
			t.Error(err)
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		reply(t, w, listFixture(t, []any{map[string]any{"id": 2, "public_id": "ord-2", "idempotency_key": nil}}, 10001, page, 1))
	})
	cursor, err := client.NewOrderScan(fixtureOrderKey, 1)
	if err != nil {
		t.Fatal(err)
	}
	total := 10001
	cursor.Page = 10000
	cursor.ObservedTotal = &total
	cursor.PreviousPageDigest = keyDigest("preceding page")
	cursor.CandidateID = "9007199254740993"
	cursor.CandidatePublicID = "ord-123"
	cursorHistory(&cursor)
	last, err := client.FindOrderPage(t.Context(), fixtureOrderKey, cursor)
	if err != nil || last.State != OrderSearchIncomplete || last.Match != nil || last.Next != nil {
		t.Fatal("budget qualified partial match", err)
	}
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	last, err = client.FindOrderPage(ctx, fixtureOrderKey, cursor)
	if !errors.Is(err, ErrUnavailable) || last.Match != nil || last.Next != nil {
		t.Fatal("cancelled partial scan qualified match", err)
	}
	changed := 10000
	cursor.ObservedTotal = &changed
	last, err = client.FindOrderPage(t.Context(), fixtureOrderKey, cursor)
	if !errors.Is(err, ErrEvidence) || last.Match != nil || last.Next != nil {
		t.Fatal("moving history qualified match", err)
	}
}

func TestOrderSearchRejectsPartiallyOverlappingCandidatePages(t *testing.T) {
	client := fixtureClient(t, func(w http.ResponseWriter, r *http.Request) {
		page, err := strconv.Atoi(r.URL.Query().Get("page"))
		if err != nil {
			t.Error(err)
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		other := map[string]any{"id": page, "public_id": "ord-" + strconv.Itoa(page), "idempotency_key": nil}
		items := []any{other, orderFixture()}
		if page == 2 {
			items = []any{orderFixture(), other}
		}
		reply(t, w, listFixture(t, items, 4, page, 2))
	})
	cursor, err := client.NewOrderScan(fixtureOrderKey, 2)
	if err != nil {
		t.Fatal(err)
	}
	first, err := client.FindOrderPage(t.Context(), fixtureOrderKey, cursor)
	if err != nil || first.Next == nil || first.Match != nil {
		t.Fatal(err)
	}
	last, err := client.FindOrderPage(t.Context(), fixtureOrderKey, *first.Next)
	if !errors.Is(err, ErrEvidence) || last.Match != nil {
		t.Fatal("overlapping offsets qualified a possibly incomplete scan", err)
	}
}

func TestOrderSearchRejectsUnrelatedRowOverlapAndTamperedSeenHistory(t *testing.T) {
	client := fixtureClient(t, func(w http.ResponseWriter, r *http.Request) {
		page, err := strconv.Atoi(r.URL.Query().Get("page"))
		if err != nil {
			t.Error(err)
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		other := map[string]any{"id": 1, "public_id": "ord-1", "idempotency_key": nil}
		items := []any{other, orderFixture()}
		if page == 2 {
			items = []any{other, map[string]any{"id": 2, "public_id": "ord-2", "idempotency_key": nil}}
		}
		reply(t, w, listFixture(t, items, 4, page, 2))
	})
	cursor, err := client.NewOrderScan(fixtureOrderKey, 2)
	if err != nil {
		t.Fatal(err)
	}
	first, err := client.FindOrderPage(t.Context(), fixtureOrderKey, cursor)
	if err != nil || first.Next == nil || first.Match != nil {
		t.Fatal(err)
	}
	last, err := client.FindOrderPage(t.Context(), fixtureOrderKey, *first.Next)
	if !errors.Is(err, ErrEvidence) || last.Match != nil {
		t.Fatal("unrelated overlapping row hid a possible duplicate", err)
	}
	for _, change := range []func(*OrderScanCursor){
		func(v *OrderScanCursor) { v.SeenIDs = v.SeenIDs[:1] },
		func(v *OrderScanCursor) { v.SeenPublicIDs = v.SeenPublicIDs[:1] },
		func(v *OrderScanCursor) { v.SeenIDs[0] = v.SeenIDs[1] },
		func(v *OrderScanCursor) { v.SeenPublicIDs[0] = v.SeenPublicIDs[1] },
		func(v *OrderScanCursor) { v.SeenIDs[0] = strings.ToUpper(v.SeenIDs[0]) },
		func(v *OrderScanCursor) { v.SeenIDs[0] = "not-a-digest" },
		func(v *OrderScanCursor) { v.CandidateID = "unseen-candidate" },
		func(v *OrderScanCursor) { v.CandidatePublicID = "ord-99" },
	} {
		bad := *first.Next
		bad.SeenIDs = append([]string(nil), bad.SeenIDs...)
		bad.SeenPublicIDs = append([]string(nil), bad.SeenPublicIDs...)
		change(&bad)
		if _, err = client.FindOrderPage(t.Context(), fixtureOrderKey, bad); !errors.Is(err, ErrInvalid) {
			t.Fatal("corrupt seen history accepted", err)
		}
	}
}

func TestOrderSearchDetectsEitherIdentityReusedAcrossPages(t *testing.T) {
	for _, repeatInternal := range []bool{false, true} {
		client := fixtureClient(t, func(w http.ResponseWriter, r *http.Request) {
			page, err := strconv.Atoi(r.URL.Query().Get("page"))
			if err != nil {
				t.Error(err)
				w.WriteHeader(http.StatusBadRequest)
				return
			}
			item := map[string]any{"id": 1, "public_id": "ord-1", "idempotency_key": nil}
			if page == 2 {
				if repeatInternal {
					item["public_id"] = "ord-2"
				} else {
					item["id"] = 2
				}
			}
			reply(t, w, listFixture(t, []any{item}, 2, page, 1))
		})
		cursor, err := client.NewOrderScan(fixtureOrderKey, 1)
		if err != nil {
			t.Fatal(err)
		}
		first, err := client.FindOrderPage(t.Context(), fixtureOrderKey, cursor)
		if err != nil || first.Next == nil {
			t.Fatal(err)
		}
		last, err := client.FindOrderPage(t.Context(), fixtureOrderKey, *first.Next)
		if !errors.Is(err, ErrEvidence) || last.Match != nil {
			t.Fatal("reused internal/public identity accepted", err)
		}
	}
}
