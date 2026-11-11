package supply

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
)

func privateFazerRequest(t *testing.T) fazerRequest {
	t.Helper()
	expected := fazercards.OrderExpectation{
		AccountPin: strings.Repeat("a", 64), IdempotencyKey: "synthetic-attempt",
		Kind: fazercards.TopUp, CategoryID: "mlbb-global", OfferID: "86-diamonds",
		Quantity: "1", ExpectedCost: "1", Recipients: map[string]string{"player_id": "synthetic-private-player", "server_id": "synthetic-zone"},
	}
	prepared, err := fazercards.BuildCreateRequest(expected)
	if err != nil {
		t.Fatal(err)
	}
	return fazerRequest{Version: 2, Expected: expected, Path: prepared.RequestPath(), Body: prepared.RequestBody(), Digest: prepared.Digest(), FingerprintKey: bytes.Repeat([]byte{7}, sha256.Size)}
}

func TestFazerRequestFingerprintHidesNativeDigestAndBindsAttempt(t *testing.T) {
	value := privateFazerRequest(t)
	digest, err := value.storageDigest("attempt-one")
	if err != nil || len(digest) != 64 || digest == value.Digest {
		t.Fatal("storage exposed the native recipient digest", err)
	}
	if _, err = hex.DecodeString(digest); err != nil {
		t.Fatal("fingerprint does not fit existing digest storage", err)
	}
	if repeated, e := value.storageDigest("attempt-one"); e != nil || repeated != digest {
		t.Fatal("same private binding was not stable", e)
	}
	if other, e := value.storageDigest("attempt-two"); e != nil || other == digest {
		t.Fatal("attempt not bound", e)
	}
	for name, change := range map[string]func(*fazerRequest){
		"key":       func(v *fazerRequest) { v.FingerprintKey[0]++ },
		"merchant":  func(v *fazerRequest) { v.Expected.AccountPin = strings.Repeat("b", 64) },
		"reference": func(v *fazerRequest) { v.Expected.IdempotencyKey = "other-reference" },
		"recipient": func(v *fazerRequest) { v.Expected.Recipients["player_id"] = "other-player" },
	} {
		t.Run(name, func(t *testing.T) {
			changed := privateFazerRequest(t)
			change(&changed)
			prepared, e := fazercards.BuildCreateRequest(changed.Expected)
			if e != nil {
				t.Fatal(e)
			}
			changed.Digest = prepared.Digest()
			other, e := changed.storageDigest("attempt-one")
			if e != nil || other == digest {
				t.Fatal("different private binding reused the fingerprint", e)
			}
		})
	}
}

func TestFazerRequestEvidenceRejectsTamperedBindings(t *testing.T) {
	value := privateFazerRequest(t)
	digest, err := value.storageDigest("attempt-one")
	if err != nil || value.verifyStorage("attempt-one", digest) != nil {
		t.Fatal("valid v2 evidence rejected", err)
	}
	if value.verifyStorage("attempt-one", value.Digest) == nil || value.verifyStorage("attempt-two", digest) == nil {
		t.Fatal("raw SHA or other attempt accepted")
	}
	for name, change := range map[string]func(*fazerRequest){
		"unknown version": func(v *fazerRequest) { v.Version = 3 },
		"missing key":     func(v *fazerRequest) { v.FingerprintKey = nil },
		"short key":       func(v *fazerRequest) { v.FingerprintKey = v.FingerprintKey[:31] },
		"changed key":     func(v *fazerRequest) { v.FingerprintKey[0]++ },
		"raw digest":      func(v *fazerRequest) { v.Digest = strings.Repeat("0", 64) },
		"merchant":        func(v *fazerRequest) { v.Expected.AccountPin = strings.Repeat("b", 64) },
		"reference":       func(v *fazerRequest) { v.Expected.IdempotencyKey = "other-reference" },
		"recipient":       func(v *fazerRequest) { v.Expected.Recipients["player_id"] = "other-player" },
		"path":            func(v *fazerRequest) { v.Path = "/giftcards/order" },
		"body":            func(v *fazerRequest) { v.Body = json.RawMessage(`{}`) },
	} {
		t.Run(name, func(t *testing.T) {
			changed := privateFazerRequest(t)
			change(&changed)
			if changed.verifyStorage("attempt-one", digest) == nil {
				t.Fatal("altered evidence accepted")
			}
		})
	}
}

func TestFazerRequestLegacyEvidenceStaysReadable(t *testing.T) {
	value := privateFazerRequest(t)
	value.Version, value.FingerprintKey = 1, nil
	if err := value.verifyStorage("attempt-one", value.Digest); err != nil {
		t.Fatal("historical evidence rejected", err)
	}
	value.Expected.Recipients["player_id"] = "other-player"
	if value.verifyStorage("attempt-one", value.Digest) == nil {
		t.Fatal("altered legacy evidence accepted")
	}
	value = privateFazerRequest(t)
	value.Version = 1
	if value.verifyStorage("attempt-one", value.Digest) == nil {
		t.Fatal("legacy version accepted a v2 key")
	}
}

func TestFazerRequestDiagnosticsRemainPrivate(t *testing.T) {
	value := privateFazerRequest(t)
	for _, text := range []string{fmt.Sprint(value), fmt.Sprintf("%+v", value), fmt.Sprintf("%#v", value)} {
		if text != "FazerCards stored purchase (private)" {
			t.Fatal("request fields exposed in diagnostics")
		}
	}
}
