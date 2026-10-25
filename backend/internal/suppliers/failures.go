package suppliers

import (
	"bytes"
	"encoding/json"
	"net/http"
	"regexp"
	"strings"
)

var failureCode = regexp.MustCompile(`^[A-Z][A-Z0-9_]{0,119}$`)

// CreateFailure is private evidence from a completed Nexus HTTP response.
// Error deliberately contains no body, recipient, credential or provider text.
type CreateFailure struct {
	Status int
	Code   string
	raw    []byte
}

func (*CreateFailure) Error() string { return "supplier order response requires review" }

// Unwrap preserves uncertainty for unknown bodies without logging them.
func (e *CreateFailure) Unwrap() error {
	if FailureDisposition(e.Code, e.Status, false) == "unknown" {
		return ErrAmbiguous
	}
	return ErrUnavailable
}

// Diagnostic returns a copy for encrypted storage only, never logs or public DTOs.
func (e *CreateFailure) Diagnostic() []byte { return bytes.Clone(e.raw) }

// FailureDisposition is deliberately allowlisted. Unknown/partial/unconfirmed
// outcomes can never authorize another POST, regardless of whether charged.
func FailureDisposition(code string, status int, verifiedFailed bool) string {
	if !verifiedFailed {
		switch code {
		case "NOT_ENOUGH_SHOP_BALANCE", "NOT_ENOGHT_SHOP_BALANCE", "NOT_ENOUGH_STOCK", "USER_REACH_LIMIT", "REGION_RESTRICTED", "INVALID_CREDENTIALS", "INVALID_AMOUNT", "PRODUCT_NOT_FOUND":
			if status != http.StatusBadRequest {
				return "unknown"
			}
		case "PRICE_CHANGED":
			if status != http.StatusConflict {
				return "unknown"
			}
		case "PROVIDER_ERROR", "PROVIDER_CANCELLED", "ROBLOX_SUPERPASS_UNAVAILABLE":
			if status != http.StatusServiceUnavailable {
				return "unknown"
			}
		default:
			return "unknown"
		}
	}
	switch code {
	case "NOT_ENOUGH_SHOP_BALANCE", "NOT_ENOGHT_SHOP_BALANCE":
		return "retry_balance"
	case "NOT_ENOUGH_STOCK", "USER_REACH_LIMIT", "PRICE_CHANGED", "PROVIDER_ERROR", "PROVIDER_CANCELLED", "ROBLOX_SUPERPASS_UNAVAILABLE":
		return "retry"
	case "REGION_RESTRICTED", "PRODUCT_ALREADY_BOUGHT", "INVALID_CREDENTIALS", "INVALID_AMOUNT", "PRODUCT_NOT_FOUND", "ROBLOX_NOT_IN_GAME", "ROBLOX_NEVER_PLAY", "ROBLOX_GAME_ERROR":
		return "terminal"
	default:
		return "unknown"
	}
}

func safeErrorCode(code string) string {
	if !failureCode.MatchString(code) {
		return ""
	}
	return code
}

func createFailure(status int, raw, request []byte, token string) *CreateFailure {
	var value struct {
		Code string `json:"errorCode"`
	}
	if decode(raw, &value) != nil {
		value.Code = ""
	}
	return &CreateFailure{Status: status, Code: safeErrorCode(value.Code), raw: redactDiagnostic(raw, request, token)}
}

// Responses are untrusted. Strip echoed authorization and submitted values
// before the encrypted staff diagnostic is retained. Do not retain headers.
func redactDiagnostic(raw, request []byte, token string) []byte {
	secrets := []string{token}
	var body struct {
		Data map[string]any `json:"deliveryData"`
	}
	if json.Unmarshal(request, &body) == nil {
		for _, value := range body.Data {
			if text, ok := value.(string); ok && text != "" {
				secrets = append(secrets, text)
			}
		}
	}
	clean := func(text string) string {
		for _, secret := range secrets {
			if secret == "" {
				continue
			}
			if len(secret) >= 4 {
				text = strings.ReplaceAll(text, secret, "[redacted]")
			} else if text == secret {
				text = "[redacted]"
			}
		}
		return text
	}
	var scrub func(any) any
	scrub = func(value any) any {
		switch item := value.(type) {
		case string:
			return clean(item)
		case []any:
			for i := range item {
				item[i] = scrub(item[i])
			}
			return item
		case map[string]any:
			for key, entry := range item {
				switch strings.ToLower(key) {
				case "authorization", "token", "password", "deliverydata", "cdkeys", "cdkey", "secret":
					item[key] = "[redacted]"
				default:
					item[key] = scrub(entry)
				}
			}
			return item
		default:
			return value
		}
	}
	var value any
	decoder := json.NewDecoder(bytes.NewReader(raw))
	decoder.UseNumber()
	if decoder.Decode(&value) == nil {
		if result, err := json.Marshal(scrub(value)); err == nil {
			return result
		}
	}
	return []byte(clean(string(raw)))
}
