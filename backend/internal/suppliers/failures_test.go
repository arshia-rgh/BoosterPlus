package suppliers

import (
	"errors"
	"net/http"
	"strings"
	"testing"
)

func TestNexusFailureSafetyClassification(t *testing.T) {
	for _, row := range []struct {
		code   string
		status int
		failed bool
		want   string
	}{
		{"NOT_ENOUGH_SHOP_BALANCE", 400, false, "retry_balance"}, {"NOT_ENOGHT_SHOP_BALANCE", 400, false, "retry_balance"},
		{"NOT_ENOUGH_STOCK", 400, false, "retry"}, {"PRICE_CHANGED", 409, false, "retry"}, {"PROVIDER_ERROR", 503, false, "retry"},
		{"PROVIDER_CANCELLED", 503, false, "retry"}, {"USER_REACH_LIMIT", 400, false, "retry"},
		{"REGION_RESTRICTED", 400, false, "terminal"}, {"PRODUCT_ALREADY_BOUGHT", 0, true, "terminal"},
		{"INVALID_CREDENTIALS", 400, false, "terminal"}, {"PRODUCT_NOT_FOUND", 400, false, "terminal"},
		{"SERVER_ERROR", 500, false, "unknown"}, {"UNKNOWN_ERROR", 500, false, "unknown"},
		{"DELIVERY_UNCONFIRMED", 500, false, "unknown"}, {"DELIVERY_UNCONFIRMED", 0, true, "unknown"},
		{"PARTIAL_FULFILLMENT", 0, true, "unknown"}, {"DUPLICATE_EXTERNAL_ID", 409, false, "unknown"},
		{"NOT_ENOUGH_SHOP_BALANCE", 500, false, "unknown"}, {"REGION_RESTRICTED", 502, false, "unknown"},
		{"NEW_CODE", 400, false, "unknown"}, {"", 0, true, "unknown"},
	} {
		t.Run(row.code+http.StatusText(row.status), func(t *testing.T) {
			if got := FailureDisposition(row.code, row.status, row.failed); got != row.want {
				t.Fatalf("classification %s, expected %s", got, row.want)
			}
		})
	}
}

func TestNexusErrorResponseIsRetainedPrivatelyAndNeverRetried(t *testing.T) {
	calls := 0
	client := fixtureClient(t, NexusSandbox, func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/api/v1/sandbox" {
			reply(t, w, `{"mode":"sandbox","realMoney":false}`)
			return
		}
		calls++
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusBadRequest)
		reply(t, w, `{"errorCode":"NOT_ENOUGH_SHOP_BALANCE","errorMessage":"Balance insufficient for synthetic-player","errorId":"019473a2-7c3f-7000-8000-000000000001","authorization":"`+testToken+`","extra":{"password":"private-test-password"}}`)
	})
	_, err := client.CreateOrder(t.Context(), testPurchase())
	var failure *CreateFailure
	if !errors.As(err, &failure) || failure.Code != "NOT_ENOUGH_SHOP_BALANCE" || calls != 1 {
		t.Fatal("error proof lost or POST repeated", err, calls)
	}
	diagnostic := string(failure.Diagnostic())
	for _, secret := range []string{testToken, "synthetic-player", "private-test-password"} {
		if strings.Contains(diagnostic, secret) || strings.Contains(err.Error(), secret) {
			t.Fatal("private value escaped diagnostic redaction")
		}
	}
	if !strings.Contains(diagnostic, "019473a2-") || !strings.Contains(diagnostic, "NOT_ENOUGH_SHOP_BALANCE") || strings.Contains(err.Error(), "Balance") {
		t.Fatal("diagnostic lost or logged")
	}
}

func TestNexusMalformedOrConflictingErrorIsNeverRetryPermission(t *testing.T) {
	for _, body := range []string{`{"errorCode":"NOT_ENOUGH_SHOP_BALANCE","errorCode":"DELIVERY_UNCONFIRMED"}`, `not json`, `{"errorCode":"private\nvalue"}`} {
		failure := createFailure(400, []byte(body), nil, testToken)
		if FailureDisposition(failure.Code, failure.Status, false) != "unknown" || !errors.Is(failure, ErrAmbiguous) {
			t.Fatal("invalid response grants retry")
		}
	}
}
