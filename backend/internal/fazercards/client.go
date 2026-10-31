// Package fazercards implements the fixed-host FazerCards API. Catalog access
// is read-only and does not activate subscriptions, fund balances or buy items.
package fazercards

import (
	"context"
	"encoding/hex"
	"errors"
	"io"
	"mime"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// Errors never include credentials, provider bodies or private account values.
var (
	ErrInvalid              = errors.New("FazerCards configuration or input invalid")
	ErrEvidence             = errors.New("FazerCards evidence invalid")
	ErrUnavailable          = errors.New("FazerCards temporarily unavailable")
	ErrUnauthorized         = errors.New("FazerCards credentials rejected")
	ErrNotFound             = errors.New("FazerCards item unavailable")
	ErrRateLimited          = errors.New("FazerCards rate limit reached")
	ErrSubscriptionInactive = errors.New("FazerCards purchasing subscription inactive")
)

const maxResponse = 8 << 20

// Config contains private API credentials, never a dashboard password.
type Config struct {
	Now func() time.Time `json:"-"`
	// LivePurchases is a process capability, not saved owner authorization.
	LivePurchases bool   `json:"-"`
	APIKey        string `json:"-"`
	// Optional separate generated webhook secret; blank leaves callbacks absent.
	WebhookSecret string `json:"-"`
	// Empty permits onboarding Account reads only, never catalog or balance reads.
	ExpectedAccountPin string `json:"-"`
}

// Client deliberately exposes no arbitrary HTTP or purchase operation.
type Client struct {
	key           string
	accountPin    string
	webhookSecret string
	origin        string
	http          *http.Client
	now           func() time.Time
	shared        *sharedReads
}

// New creates a bounded, nonredirecting production reader. The trial is live.
func New(cfg Config) (*Client, error) {
	if !strings.HasPrefix(cfg.APIKey, "fc_") || len(cfg.APIKey) < 16 || len(cfg.APIKey) > 1024 {
		return nil, ErrInvalid
	}
	for _, ch := range cfg.APIKey {
		if ch < 33 || ch > 126 {
			return nil, ErrInvalid
		}
	}
	if cfg.ExpectedAccountPin != "" {
		if _, err := hex.DecodeString(cfg.ExpectedAccountPin); err != nil || len(cfg.ExpectedAccountPin) != 64 || strings.ToLower(cfg.ExpectedAccountPin) != cfg.ExpectedAccountPin {
			return nil, ErrInvalid
		}
	}
	if !validWebhookSecret(cfg.WebhookSecret) || cfg.WebhookSecret != "" && cfg.WebhookSecret == cfg.APIKey {
		return nil, ErrInvalid
	}
	if cfg.Now == nil {
		cfg.Now = time.Now
	}
	return &Client{now: cfg.Now, shared: &sharedReads{}, key: cfg.APIKey, accountPin: cfg.ExpectedAccountPin, webhookSecret: cfg.WebhookSecret, origin: "https://api.fzr.cards", http: &http.Client{
		Timeout:       30 * time.Second,
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}}, nil
}

// ReadError conveys only bounded status and retry timing, never raw diagnostics.
type ReadError struct {
	Status     int
	RetryAfter time.Duration
	cause      error
}

func (e *ReadError) Error() string { return e.cause.Error() }

// Unwrap supports classification without exposing a supplier response body.
func (e *ReadError) Unwrap() error { return e.cause }

func readError(response *http.Response) error {
	cause := ErrUnavailable
	switch response.StatusCode {
	case http.StatusUnauthorized, http.StatusForbidden:
		cause = ErrUnauthorized
	case http.StatusNotFound:
		cause = ErrNotFound
	case http.StatusTooManyRequests:
		cause = ErrRateLimited
	}
	delay := time.Duration(0)
	if seconds, err := strconv.ParseInt(response.Header.Get("Retry-After"), 10, 64); err == nil && seconds > 0 {
		if seconds > 3600 {
			seconds = 3600
		}
		delay = time.Duration(seconds) * time.Second
	}
	return &ReadError{Status: response.StatusCode, RetryAfter: delay, cause: cause}
}

func (c *Client) read(ctx context.Context, path string, query url.Values, destination any) (resultErr error) {
	if !strings.HasPrefix(path, "/") || strings.ContainsAny(path, "?#\\\r\n") {
		return ErrInvalid
	}
	endpoint := c.origin + "/api/v2" + path
	if len(query) > 0 {
		endpoint += "?" + query.Encode()
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return ErrInvalid
	}
	req.Header.Set("X-Api-Key", c.key)
	req.Header.Set("Accept", "application/json")
	response, err := c.http.Do(req)
	if err != nil {
		return ErrUnavailable
	}
	defer func() {
		if closeErr := response.Body.Close(); closeErr != nil {
			resultErr = ErrUnavailable
		}
	}()
	if response.StatusCode != http.StatusOK {
		return readError(response)
	}
	media, _, err := mime.ParseMediaType(response.Header.Get("Content-Type"))
	if err != nil || media != "application/json" {
		return ErrEvidence
	}
	raw, err := io.ReadAll(io.LimitReader(response.Body, maxResponse+1))
	if err != nil {
		return ErrUnavailable
	}
	defer clear(raw)
	if len(raw) > maxResponse {
		return ErrEvidence
	}
	var envelope struct {
		OK *bool `json:"ok"`
	}
	if suppliers.DecodeEvidenceJSON(raw, &envelope) != nil || envelope.OK == nil || !*envelope.OK || suppliers.DecodeEvidenceJSON(raw, destination) != nil {
		return ErrEvidence
	}
	return nil
}
