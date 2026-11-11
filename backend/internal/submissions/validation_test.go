package submissions

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/santhosh-tekuri/jsonschema/v6"

	"github.com/arshia-rgh/BoosterPlus/backend/api"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/media"
)

func TestEditIssuesIdentifyEditableFields(t *testing.T) {
	issues := editIssues(Edit{Title: "", OwnershipNotes: strings.Repeat("a", 2001)})
	if len(issues) != 2 || issues[0].Path != "title" || issues[1].Path != "ownership_notes" {
		t.Fatal(issues)
	}
	if issues = editIssues(Edit{Title: "Private account", OwnershipNotes: "Optional notes"}); len(issues) != 0 {
		t.Fatal(issues)
	}
}

func TestFieldRejectionIsAvailableToTheSellerUI(t *testing.T) {
	issues := editIssues(Edit{Title: "", OwnershipNotes: strings.Repeat("a", 2001)})
	response := httptest.NewRecorder()
	if err := failure(response, &catalog.Invalid{Issues: issues}); err != nil {
		t.Fatal(err)
	}
	if response.Code != http.StatusUnprocessableEntity {
		t.Fatal(response.Code)
	}
	var payload struct {
		Code   string          `json:"code"`
		Issues []catalog.Issue `json:"issues"`
	}
	if err := json.Unmarshal(response.Body.Bytes(), &payload); err != nil {
		t.Fatal(err)
	}
	if payload.Code != "submission_invalid" || len(payload.Issues) != 2 || payload.Issues[0].Path != "title" || payload.Issues[1].Path != "ownership_notes" {
		t.Fatal(payload)
	}
}

func TestMediaInputAcceptsOnlyFixedSlotsAndCanonicalIDs(t *testing.T) {
	t.Parallel()
	id := "0190b5d2-7c1a-7c4e-9a3b-5b8f0e6d2a11"
	for _, slot := range []string{"profile", "seasons", "other", "video"} {
		if !validMediaInput(MediaInput{Slot: slot, MediaID: id}) || !validMediaInput(MediaInput{Slot: slot}) {
			t.Fatal("fixed slot refused", slot)
		}
	}
	for name, input := range map[string]MediaInput{
		"unknown slot":   {Slot: "history", MediaID: id},
		"empty slot":     {MediaID: id},
		"cased slot":     {Slot: "Profile", MediaID: id},
		"upper-case id":  {Slot: "profile", MediaID: strings.ToUpper(id)},
		"braced id":      {Slot: "profile", MediaID: "{" + id + "}"},
		"short id":       {Slot: "video", MediaID: id[:35]},
		"object key":     {Slot: "other", MediaID: "clean/" + id},
		"whitespace id":  {Slot: "seasons", MediaID: " " + id},
		"non-uuid value": {Slot: "seasons", MediaID: "latest"},
	} {
		if validMediaInput(input) {
			t.Fatal("invalid media input accepted:", name)
		}
	}
}

func TestMediaErrorsUseSubmissionResponses(t *testing.T) {
	t.Parallel()
	for _, tc := range []struct {
		err    error
		status int
		code   string
		path   string
	}{
		{media.ErrInvalid, http.StatusUnprocessableEntity, "submission_invalid", ""},
		{media.ErrConflict, http.StatusConflict, "submission_conflict", ""},
		{&catalog.Invalid{Issues: []catalog.Issue{{Path: "media.profile", Message: "Add a profile picture before submitting."}}}, http.StatusUnprocessableEntity, "submission_invalid", "media.profile"},
		{&catalog.Invalid{Issues: []catalog.Issue{{Path: "media.video", Message: "Add a video of your Elite and higher skins."}}}, http.StatusUnprocessableEntity, "submission_invalid", "media.video"},
	} {
		response := httptest.NewRecorder()
		if err := failure(response, tc.err); err != nil {
			t.Fatal(err)
		}
		var payload struct {
			Code   string          `json:"code"`
			Issues []catalog.Issue `json:"issues"`
		}
		if err := json.Unmarshal(response.Body.Bytes(), &payload); err != nil {
			t.Fatal(err)
		}
		if response.Code != tc.status || payload.Code != tc.code {
			t.Fatal(tc.err, response.Code, payload.Code)
		}
		if tc.path != "" && (len(payload.Issues) != 1 || payload.Issues[0].Path != tc.path || payload.Issues[0].Message == "") {
			t.Fatal("media correction must identify the seller's field", payload.Issues)
		}
	}
}

func TestMediaInputRejectsUnknownFields(t *testing.T) {
	t.Parallel()
	request := httptest.NewRequestWithContext(t.Context(), http.MethodPost, "/api/v1/submissions/x/media", strings.NewReader(`{"slot":"profile","media_id":"","state":"draft"}`))
	request.Header.Set("Content-Type", "application/json")
	var input MediaInput
	if err := read(request, &input); err == nil {
		t.Fatal("unknown media field accepted")
	}
}

func TestMediaShapesMatchContract(t *testing.T) {
	t.Parallel()
	var contract any
	if err := json.Unmarshal(api.Contract, &contract); err != nil {
		t.Fatal(err)
	}
	compiler := jsonschema.NewCompiler()
	if err := compiler.AddResource("contract.json", contract); err != nil {
		t.Fatal(err)
	}
	check := func(name string, value any) error {
		schema, err := compiler.Compile("contract.json#/components/schemas/" + name)
		if err != nil {
			t.Fatal(err)
		}
		encoded, err := json.Marshal(value)
		if err != nil {
			t.Fatal(err)
		}
		var data any
		if err = json.Unmarshal(encoded, &data); err != nil {
			t.Fatal(err)
		}
		return schema.Validate(data)
	}
	id := "0190b5d2-7c1a-7c4e-9a3b-5b8f0e6d2a11"
	bound := time.Date(2026, 10, 29, 9, 0, 0, 0, time.UTC)
	for name, value := range map[string]any{
		"SubmissionMediaInput": MediaInput{Slot: media.SlotVideo, MediaID: id},
		"SubmissionMediaFile":  media.SlotMedia{Slot: media.SlotVideo, Kind: "video", ID: id, Current: true, State: "ready", Size: 1 << 20, ContentType: "video/mp4", BoundAt: bound, DurationMS: 12000, Width: 1280, Height: 720},
	} {
		if err := check(name, value); err != nil {
			t.Fatal(name, err)
		}
	}
	if err := check("SubmissionMediaInput", MediaInput{Slot: media.SlotProfile}); err != nil {
		t.Fatal("clearing a slot must match the contract", err)
	}
	for name, value := range map[string]any{
		"SubmissionMediaInput": map[string]any{"slot": "history", "media_id": id},
		"SubmissionMediaFile":  map[string]any{"slot": "profile", "kind": "audio", "id": id, "current": true, "state": "ready", "size": 1, "content_type": "image/webp", "bound_at": bound},
	} {
		if check(name, value) == nil {
			t.Fatal("contract accepted invalid", name)
		}
	}
}
