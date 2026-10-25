package suppliers

import (
	"encoding/json"
	"errors"
	"net/http"
	"testing"
)

func TestReleaseMetadataAndAvailabilityEvidence(t *testing.T) {
	reviewed, raw := nexusQuoteFixture(t)
	for _, tc := range []struct {
		name     string
		released *bool
		empty    bool
		changed  bool
		want     error
		status   string
	}{
		{name: "missing is unknown", status: "unknown"},
		{name: "explicit release", released: boolPointer(true), status: "released"},
		{name: "unreleased without quote", released: boolPointer(false), empty: true, want: ErrUnreleased, status: "unreleased"},
		{name: "requirements still reviewed while unreleased", released: boolPointer(false), changed: true, want: ErrChanged, status: "unreleased"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var body map[string]any
			if err := json.Unmarshal([]byte(raw), &body); err != nil {
				t.Fatal(err)
			}
			metadata, ok := body["metadata"].(map[string]any)
			if !ok {
				t.Fatal("missing synthetic metadata")
			}
			if tc.released != nil {
				metadata["isReleased"] = *tc.released
			}
			if tc.empty {
				delete(body, "quote")
			}
			if tc.changed {
				body["description"] = "Changed delivery instructions"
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
			if !errors.Is(err, tc.want) || ReleaseStatus(quote.Product) != tc.status {
				t.Fatalf("status=%s err=%v", ReleaseStatus(quote.Product), err)
			}
		})
	}
}
func boolPointer(value bool) *bool { return &value }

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
