package fulfillment

import (
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/vault"
)

func TestHistoricalWinRateStillPassesHandoffValidation(t *testing.T) {
	release := catalog.Release{Configuration: catalog.Configuration{Services: []catalog.ServiceDefinition{{
		Key: "boost", Fulfillment: &catalog.FulfillmentPolicy{Mode: "account", SecretHours: 24},
		Fields: []catalog.Field{
			{Key: "requested_win_rate", Type: "decimal", Stage: "estimate", Unit: "%", Min: "0", Max: "100", Step: "0.1"},
			{Key: "player", Type: "short_text", Stage: "fulfillment", Required: true, MinLength: 1, MaxLength: 40},
		},
	}}}}
	snapshot, err := document(release)
	if err != nil {
		t.Fatal(err)
	}
	row := &ent.Order{Service: "boost", Snapshot: snapshot, Answers: map[string]any{"requested_win_rate": "85"}}
	work := &ent.Fulfillment{Answers: map[string]any{"player": "fixture-player"}}
	validated, err := handoffValidation(row, work)
	if err != nil || len(validated.Issues) != 0 || string(validated.Answers["requested_win_rate"]) != `"85"` {
		t.Fatalf("accepted historical guarantee blocked during handoff: %+v, %v", validated, err)
	}
	work.Answers = map[string]any{}
	validated, err = handoffValidation(row, work)
	if err != nil || len(validated.Issues) != 1 || validated.Issues[0].Path != "player" {
		t.Fatalf("historical compatibility skipped required fulfillment details: %+v, %v", validated, err)
	}
}

func TestOnlyFulfillmentIssuesBlockWork(t *testing.T) {
	release := catalog.Release{Configuration: catalog.Configuration{Services: []catalog.ServiceDefinition{{
		Key: "boost", Fulfillment: &catalog.FulfillmentPolicy{Mode: "account", SecretHours: 24},
		Fields: []catalog.Field{
			{Key: "mode", Type: "select", Stage: "estimate", Options: []catalog.Option{{Key: "solo", Label: "Solo"}}},
			{Key: "notes", Type: "short_text", Stage: "order", Required: true, MinLength: 5, MaxLength: 10},
			{Key: "player", Label: "Player ID", Type: "short_text", Stage: "fulfillment", Required: true, MinLength: 1, MaxLength: 40},
		},
	}}}}
	snapshot, err := document(release)
	if err != nil {
		t.Fatal(err)
	}
	// An accepted row whose earlier answers today's rules would refuse.
	row := &ent.Order{Service: "boost", Snapshot: snapshot, Answers: map[string]any{"mode": "retired_option", "notes": "x"}}
	work := &ent.Fulfillment{Answers: map[string]any{"player": "fixture-player"}}
	validated, err := handoffValidation(row, work)
	if err != nil || len(validated.Issues) != 0 {
		t.Fatalf("historical answer blocked work permanently: %+v, %v", validated.Issues, err)
	}
	work.Answers = map[string]any{}
	validated, err = handoffValidation(row, work)
	if err != nil || len(validated.Issues) != 1 || validated.Issues[0].Path != "player" {
		t.Fatalf("missing game ID stopped blocking: %+v, %v", validated.Issues, err)
	}
	if labels := catalog.FulfillmentFieldLabels(release.Configuration.Services[0], validated.Issues); len(labels) != 1 || labels[0] != "Player ID" {
		t.Fatalf("blocker named the wrong field: %v", labels)
	}
}

func TestBlockedWorkKeepsConflictMeaningAndHasOwnCode(t *testing.T) {
	for requirement, code := range map[string]string{
		requirePay: "work_needs_pay_agreement", requireCase: "work_service_hold", requireDetails: "work_needs_details",
		requireAccess: "work_needs_game_access", requireSession: "work_needs_confirmed_session",
	} {
		blocked := &Blocked{Requirement: requirement}
		if blocked.code() != code || !errors.Is(blocked, ErrConflict) {
			t.Errorf("%s: code %s", requirement, blocked.code())
		}
		recorder := httptest.NewRecorder()
		if err := handleError(recorder, fmt.Errorf("wrapped: %w", blocked)); err != nil || recorder.Code != http.StatusConflict || !strings.Contains(recorder.Body.String(), code) {
			t.Errorf("%s: wrote %d %s, %v", requirement, recorder.Code, recorder.Body.String(), err)
		}
	}
	for _, scenario := range []struct {
		err    error
		status int
		code   string
	}{
		{ErrConflict, http.StatusConflict, "fulfillment_conflict"},
		{ErrBookingSlotTaken, http.StatusConflict, "booking_slot_taken"},
		{ErrBookingAvailability, http.StatusConflict, "booking_availability_off"},
		{ErrBookingProposals, http.StatusConflict, "booking_too_many_proposals"},
		{ErrBoosterIneligible, http.StatusConflict, "booster_not_eligible"},
		{ErrPayChanged, http.StatusConflict, "pay_offer_changed"},
		{ErrDetailsLocked, http.StatusConflict, "work_details_locked"},
		{vault.ErrUnavailable, http.StatusServiceUnavailable, "protected_transfer_unavailable"},
	} {
		recorder := httptest.NewRecorder()
		if err := handleError(recorder, scenario.err); err != nil || recorder.Code != scenario.status || !strings.Contains(recorder.Body.String(), `"`+scenario.code+`"`) {
			t.Errorf("%v: wrote %d %s, %v", scenario.err, recorder.Code, recorder.Body.String(), err)
		}
	}
}

func TestReadsCountApartFromChanges(t *testing.T) {
	for _, scenario := range []struct {
		pattern, scope string
		limit          int
		wantScope      string
		wantLimit      int
	}{
		{"GET /api/v1/booster/fulfillment/{id}", "fulfillment-booster", 300, "fulfillment-booster-read", readRateLimit},
		{"GET /api/v1/admin/fulfillment/{id}/readiness", "fulfillment-admin", 300, "fulfillment-admin-read", readRateLimit},
		{"POST /api/v1/booster/fulfillment/{id}/{action}", "fulfillment-booster", 300, "fulfillment-booster", 300},
		{"POST /api/v1/admin/fulfillment/{id}/assign", "fulfillment-admin", 300, "fulfillment-admin", 300},
		{"POST /api/v1/booster/fulfillment/{id}/secret/reveal", "fulfillment-booster", 300, "fulfillment-booster", 300},
		{"GET /api/v1/booster/earnings/{id}", "booster-earnings", 120, "booster-earnings-read", readRateLimit},
		{"POST /api/v1/booster/earnings/{id}/accept", "booster-earnings", 120, "booster-earnings", 120},
	} {
		scope, limit := routeRate(scenario.pattern, scenario.scope, scenario.limit)
		if scope != scenario.wantScope || limit != scenario.wantLimit {
			t.Errorf("%s: got %s/%d", scenario.pattern, scope, limit)
		}
	}
	if readRateLimit < 25*240 {
		t.Fatal("read limit no longer covers the sized tabs")
	}
}

func TestChangedLabelsNeverCarryValues(t *testing.T) {
	service := catalog.ServiceDefinition{Fields: []catalog.Field{
		{Key: "mode", Label: "Mode", Stage: "estimate"},
		{Key: "player", Label: "MLBB User ID", Stage: "fulfillment"},
		{Key: "zone", Label: "MLBB Zone ID", Stage: "fulfillment"},
	}}
	got := changedLabels(service, map[string]any{"player": "111", "zone": "22", "mode": "a"}, map[string]any{"player": "999", "zone": "22", "mode": "b"})
	if len(got) != 1 || got[0] != "MLBB User ID" {
		t.Fatalf("labels: %v", got)
	}
	if got = changedLabels(service, map[string]any{}, map[string]any{"zone": ""}); len(got) != 0 {
		t.Fatalf("blank answer counted as a change: %v", got)
	}
}
