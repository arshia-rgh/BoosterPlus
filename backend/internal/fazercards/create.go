package fazercards

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"mime"
	"net/http"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// ErrCreationUncertain never contains a provider body or recipient. Reconcile
// the original durable attempt; neither this error nor HTTP status allows retry.
var ErrCreationUncertain = errors.New("FazerCards purchase outcome requires reconciliation")

// CreationState describes this single dispatch, not customer fulfillment.
type CreationState string

// Only a pre-dispatch failure proves that this method did not submit a purchase.
const (
	CreationNotSent   CreationState = "not_sent"
	CreationAccepted  CreationState = "accepted"
	CreationUncertain CreationState = "uncertain"
)

// CreateOutcome contains no customer-facing supplier prose. Accepted means an
// exact creation receipt was validated, not that codes/delivery were verified.
// There is deliberately no safe-retry or no-charge inference for HTTP failures.
type CreateOutcome struct {
	State       CreationState `json:"state"`
	HTTPStatus  int           `json:"-"`
	RetryAfter  time.Duration `json:"-"`
	Order       OrderEvidence `json:"-"`
	Bound       BoundOrder    `json:"-"`
	diagnostic  []byte
	recoverable bool
}

// Recoverable permits only bounded same-request reconciliation of transport
// failures, rate limits and server failures. It is never a new-purchase permit.
func (r CreateOutcome) Recoverable() bool { return r.recoverable }

// Diagnostic returns a bounded private response for encrypted staff evidence.
// It is never included in ordinary JSON views or error strings.
func (r CreateOutcome) Diagnostic() []byte { return append([]byte(nil), r.diagnostic...) }

// String prevents incidental logs from dumping supplier or recipient evidence.
func (r CreateOutcome) String() string { return "FazerCards creation result (private)" }

// GoString also protects diagnostic %#v formatting.
func (r CreateOutcome) GoString() string { return r.String() }

// PurchaseClient is isolated from catalog registration and runtime activation.
// Constructing it grants no permission to spend; the worker's durable paid-order
// fence, per-provider switches and selected-route checks must precede Create.
type PurchaseClient struct{ reader *Client }

// NewPurchaseClient requires an enrolled merchant, not merely an API key.
func NewPurchaseClient(cfg Config) (*PurchaseClient, error) {
	if cfg.ExpectedAccountPin == "" {
		return nil, ErrInvalid
	}
	reader, err := New(cfg)
	if err != nil {
		return nil, err
	}
	return &PurchaseClient{reader: reader}, nil
}

// Create issues one native POST only. It never follows a redirect, queries an
// alternate supplier, retries a POST or treats cancellation as a rollback.
// Bounded same-request recovery uses Recover, never a new Create call or key.
func (c *PurchaseClient) Create(ctx context.Context, prepared PreparedCreate) (result CreateOutcome, resultErr error) {
	return c.submit(ctx, prepared, nil)
}

// CreateAuthorized runs the durable worker's final guard after the account
// read and immediately before its initial POST. It never retries internally.
func (c *PurchaseClient) CreateAuthorized(ctx context.Context, prepared PreparedCreate, authorize func(context.Context) error) (CreateOutcome, error) {
	if authorize == nil {
		return CreateOutcome{State: CreationNotSent}, ErrInvalid
	}
	return c.submit(ctx, prepared, authorize)
}

// RecoveryWindow deliberately ends a day before the supplier's seven-day
// retention boundary. The durable first-attempt time must never be refreshed.
const RecoveryWindow = 6 * 24 * time.Hour

// Recover reuses the exact sealed request after account verification and the
// caller's final durable claim. authorize must recheck paid/order/route state,
// the fresh quote, the immutable deadline and the persisted recovery budget.
// It is called once immediately before the POST; a failed claim sends nothing.
func (c *PurchaseClient) Recover(ctx context.Context, prepared PreparedCreate, firstAttempt time.Time, authorize func(context.Context) error) (CreateOutcome, error) {
	if authorize == nil || c == nil || c.reader == nil {
		return CreateOutcome{State: CreationNotSent}, ErrInvalid
	}
	return c.submit(ctx, prepared, func(ctx context.Context) error {
		if !RecoveryAllowed(firstAttempt, c.reader.now()) {
			return ErrUnavailable
		}
		if err := authorize(ctx); err != nil {
			return err
		}
		if !RecoveryAllowed(firstAttempt, c.reader.now()) {
			return ErrUnavailable
		}
		return nil
	})
}

// RecoveryAllowed rejects missing/future times as well as expired attempts.
func RecoveryAllowed(firstAttempt, now time.Time) bool {
	return !firstAttempt.IsZero() && !now.Before(firstAttempt) && now.Before(firstAttempt.Add(RecoveryWindow))
}

func (c *PurchaseClient) submit(ctx context.Context, prepared PreparedCreate, authorize func(context.Context) error) (result CreateOutcome, resultErr error) {
	ctx, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()
	result.State = CreationNotSent
	if c == nil || c.reader == nil || !prepared.valid() || prepared.expected.AccountPin != c.reader.accountPin {
		return result, ErrInvalid
	}
	if err := c.reader.verifyPurchaseAccount(ctx); err != nil {
		return result, err
	}
	if authorize != nil {
		if err := authorize(ctx); err != nil {
			return result, err
		}
	}
	if ctx.Err() != nil {
		return result, ErrUnavailable
	}
	// An opaque ReadCloser leaves GetBody nil. A bytes.Reader directly passed
	// to NewRequest would enable net/http transport replays of an idempotent
	// POST on a reused connection because this request has Idempotency-Key.
	request, err := http.NewRequestWithContext(ctx, http.MethodPost, c.reader.origin+"/api/v2"+prepared.path, io.NopCloser(bytes.NewReader(prepared.body)))
	if err != nil {
		return result, ErrInvalid
	}
	request.ContentLength = int64(len(prepared.body))
	request.Header.Set("X-Api-Key", c.reader.key)
	request.Header.Set("Accept", "application/json")
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("Idempotency-Key", prepared.expected.IdempotencyKey)
	result.State = CreationUncertain
	response, err := c.reader.http.Do(request)
	if err != nil {
		result.recoverable = true
		return result, ErrCreationUncertain
	}
	defer func() {
		if closeErr := response.Body.Close(); closeErr != nil {
			result.State = CreationUncertain
			resultErr = ErrCreationUncertain
		}
	}()
	result.HTTPStatus = response.StatusCode
	if response.StatusCode != http.StatusOK {
		result.recoverable = response.StatusCode == http.StatusTooManyRequests || response.StatusCode >= 500 && response.StatusCode <= 599
		var failure *ReadError
		if errors.As(readError(response), &failure) {
			result.RetryAfter = failure.RetryAfter
		}
		raw, readErr := io.ReadAll(io.LimitReader(response.Body, 32769))
		defer clear(raw)
		if readErr == nil {
			result.diagnostic = c.creationDiagnostic(response.StatusCode, raw)
		}
		return result, ErrCreationUncertain
	}
	media, _, err := mime.ParseMediaType(response.Header.Get("Content-Type"))
	if err != nil || media != "application/json" {
		raw, readErr := io.ReadAll(io.LimitReader(response.Body, 32769))
		defer clear(raw)
		if readErr == nil {
			result.diagnostic = c.creationDiagnostic(response.StatusCode, raw)
		}
		return result, ErrCreationUncertain
	}
	raw, err := io.ReadAll(io.LimitReader(response.Body, maxResponse+1))
	defer clear(raw)
	if len(raw) > 0 {
		result.diagnostic = c.creationDiagnostic(response.StatusCode, raw)
	}
	if err != nil || len(raw) > maxResponse {
		result.recoverable = err != nil && len(raw) <= maxResponse
		return result, ErrCreationUncertain
	}
	var envelope struct {
		OK    *bool           `json:"ok"`
		Order json.RawMessage `json:"order"`
	}
	if suppliers.DecodeEvidenceJSON(raw, &envelope) != nil || envelope.OK == nil || !*envelope.OK {
		return result, ErrCreationUncertain
	}
	order, err := decodeOrder(envelope.Order, c.reader.accountPin, true)
	if err != nil {
		return result, ErrCreationUncertain
	}
	// This is local transport correlation, never a fabricated echoed key.
	order.requestKey = prepared.expected.IdempotencyKey
	bound, err := BindOrder(prepared.expected, order)
	if err != nil {
		return result, ErrCreationUncertain
	}
	// POST correlation proves creation identity, but must not become the full
	// authenticated GET evidence required by the fulfillment state machine.
	order.fullDetail = false
	result.State, result.Order, result.Bound = CreationAccepted, order, bound
	return result, nil
}

// Retain bounded creation evidence even for successful or malformed receipts.
// Only encrypted staff diagnostics may consume this private response body.
func (c *PurchaseClient) creationDiagnostic(status int, raw []byte) []byte {
	redacted := bytes.ReplaceAll(raw, []byte(c.reader.key), []byte("[redacted]"))
	defer clear(redacted)
	value, err := json.Marshal(struct {
		Status    int    `json:"http_status"`
		Body      string `json:"body"`
		Truncated bool   `json:"truncated"`
	}{status, string(redacted[:min(len(redacted), 32768)]), len(raw) > 32768})
	if err != nil {
		return nil
	}
	return value
}
