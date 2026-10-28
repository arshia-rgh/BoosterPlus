package suppliers

import "encoding/json"

// SourceEvidence preserves native identifiers and complete declarative input
// descriptors. Unknown semantics are retained for staff review, not executed.
// API credentials and recipient values must never be placed in this structure.
type SourceEvidence struct {
	Family     string            `json:"family"`
	CategoryID string            `json:"category_id"`
	OfferID    string            `json:"offer_id"`
	Fields     []json.RawMessage `json:"fields,omitempty"`
	// Stock is volatile availability evidence, never a contractual quantity limit.
	Stock   *int `json:"stock,omitempty"`
	Minimum *int `json:"minimum,omitempty"`
	Maximum *int `json:"maximum,omitempty"`
}
