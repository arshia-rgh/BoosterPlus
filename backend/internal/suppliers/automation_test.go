package suppliers

import (
	"encoding/json"
	"errors"
	"net/http"
	"testing"
)

func TestReleaseMetadataDoesNotControlCatalogOrQuotes(t *testing.T) {
	reviewed, raw := nexusQuoteFixture(t)
	// Historical bindings may contain false; the current wire value is irrelevant.
	old := false
	reviewed.IsReleased = &old
	for _, tc := range []struct {
		name                             string
		metadata                         any
		missing, empty, changed, partial bool
		want                             error
	}{
		{name: "missing", missing: true}, {name: "false", metadata: false}, {name: "true", metadata: true},
		{name: "null"}, {name: "text", metadata: "draft"}, {name: "number", metadata: 3}, {name: "object", metadata: map[string]any{"ignored": true}},
		{name: "missing quote still invalid", metadata: false, empty: true, want: ErrEvidence},
		{name: "changed requirements still blocked", metadata: false, changed: true, want: ErrChanged},
		{name: "partial fulfillment still blocked", metadata: false, partial: true, want: ErrUnavailable},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var body map[string]any
			if err := json.Unmarshal([]byte(raw), &body); err != nil {
				t.Fatal(err)
			}
			metadata, ok := body["metadata"].(map[string]any)
			if !ok {
				t.Fatal("missing metadata")
			}
			if tc.missing {
				delete(metadata, "isReleased")
			} else {
				metadata["isReleased"] = tc.metadata
			}
			if tc.empty {
				delete(body, "quote")
			}
			if tc.changed {
				body["description"] = "Changed delivery instructions"
			}
			if tc.partial {
				body["availableAmount"] = 0.5
			}
			encoded, err := json.Marshal(body)
			if err != nil {
				t.Fatal(err)
			}
			client := fixtureClient(t, NexusSandbox, func(w http.ResponseWriter, r *http.Request) {
				if r.Method != http.MethodGet {
					t.Fatal("non-read request")
				}
				reply(t, w, string(encoded))
			})
			quote, err := client.QuoteOffer(t.Context(), reviewed, "default", "1.2")
			if !errors.Is(err, tc.want) {
				t.Fatalf("quote error=%v want=%v", err, tc.want)
			}
			if err == nil && (quote.Product.IsReleased != nil || quote.TotalCost != "0.618") {
				t.Fatal("metadata affected quote", quote)
			}
			var catalog map[string]any
			if err = json.Unmarshal([]byte(nexusCatalogFixture), &catalog); err != nil {
				t.Fatal(err)
			}
			catalog["products"] = []any{body}
			data, err := json.Marshal(catalog)
			if err != nil {
				t.Fatal(err)
			}
			imported, err := normalizeNexus(NexusSandbox, data)
			if err != nil || len(imported.Products) != 1 || imported.Products[0].IsReleased != nil {
				t.Fatal("metadata affected import", err)
			}
		})
	}
}

func TestSupplierReadErrorsDoNotFabricateUnavailability(t *testing.T) {
	for _, status := range []int{404, 410, 429, 500, 503, 401} {
		t.Run(http.StatusText(status), func(t *testing.T) {
			reviewed, _ := nexusQuoteFixture(t)
			client := fixtureClient(t, NexusSandbox, func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(status) })
			_, err := client.QuoteOffer(t.Context(), reviewed, "default", "1.2")
			if !errors.Is(err, ErrUnavailable) || InconclusiveRead(err) != (status != 404 && status != 410) {
				t.Fatal("wrong evidence class", status, err)
			}
		})
	}
	if !InconclusiveRead(readFailure(http.MethodGet, 0)) || InconclusiveRead(readFailure(http.MethodPost, 503)) {
		t.Fatal("transport or purchase behavior changed")
	}
}
