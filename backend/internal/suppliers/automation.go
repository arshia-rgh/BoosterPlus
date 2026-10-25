package suppliers

import (
	"errors"
	"net/http"
	"time"
)

// ReadFailure distinguishes confirmed absence from an inconclusive GET failure.
// It preserves the old unavailable category for non-automation callers and never
// retains a credential, recipient value or arbitrary provider response.
type ReadFailure struct{ Status int }

func (e *ReadFailure) Error() string { return "supplier read failed" }
func (e *ReadFailure) Unwrap() error { return ErrUnavailable }
func readFailure(method string, status int) error {
	if method == http.MethodGet {
		return &ReadFailure{Status: status}
	}
	return ErrUnavailable
}

// InconclusiveRead must not be used as evidence to remove a supplier product.
func InconclusiveRead(err error) bool {
	var failure *ReadFailure
	return errors.As(err, &failure) && failure.Status != http.StatusNotFound && failure.Status != http.StatusGone
}

// AutomationState is private durable evidence for one prepared listing. An
// approval snapshot authorizes only its exact saved draft and source binding.
type AutomationState struct {
	Hold               string          `json:"hold"`
	Release            string          `json:"release"`
	Availability       string          `json:"availability"`
	Issue              string          `json:"issue"`
	LastSuccess        *time.Time      `json:"last_success,omitempty"`
	Recoveries         int             `json:"recoveries"`
	RetryStep          int             `json:"retry_step"`
	ObservedUnreleased bool            `json:"observed_unreleased"`
	Approval           string          `json:"approval,omitempty"`
	ApprovedVersion    int             `json:"approved_version,omitempty"`
	ApprovedDraft      map[string]any  `json:"approved_draft,omitempty"`
	ApprovedBinding    *ListingBinding `json:"approved_binding,omitempty"`
	LastAction         string          `json:"last_action,omitempty"`
	LastActionAt       *time.Time      `json:"last_action_at,omitempty"`
}

// ReleaseStatus retains the difference between absent and explicitly false.
func ReleaseStatus(product Product) string {
	if product.IsReleased == nil {
		return "unknown"
	}
	if *product.IsReleased {
		return "released"
	}
	return "unreleased"
}
