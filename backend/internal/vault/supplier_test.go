package vault

import (
	"bytes"
	"testing"

	"github.com/google/uuid"
)

func TestSupplierDeliveryBoundDoesNotWidenCredentialLimits(t *testing.T) {
	keys, err := NewKeyring("fixture", map[string][]byte{"fixture": bytes.Repeat([]byte{1}, 32)})
	if err != nil {
		t.Fatal(err)
	}
	id, resource, owner := uuid.NewString(), uuid.NewString(), uuid.NewString()
	value := bytes.Repeat([]byte("k"), maxSupplierDeliveryBytes)
	scope := Scope{Purpose: "supplier_delivery", ResourceID: resource, OwnerID: owner}
	envelope, err := keys.Seal(id, scope, value)
	if err != nil {
		t.Fatal(err)
	}
	opened, err := keys.Open(id, scope, envelope)
	if err != nil || !bytes.Equal(opened, value) {
		t.Fatal("bounded delivery lost", err)
	}
	if _, err = keys.Seal(id, scope, append(value, 'x')); err == nil {
		t.Fatal("unbounded delivery")
	}
	for _, purpose := range []string{"supplier_input", "game_access", "account_transfer", "chat_form"} {
		other := Scope{Purpose: purpose, ResourceID: resource, OwnerID: owner}
		if _, err = keys.Seal(id, other, value[:MaxBytes+1]); err == nil {
			t.Fatal("credential limit widened", purpose)
		}
		if _, err = keys.Open(id, other, envelope); err == nil {
			t.Fatal("delivery envelope crossed scope", purpose)
		}
	}
}

func TestSupplierRequestBoundAndAttemptScopeIsolation(t *testing.T) {
	keys, err := NewKeyring("fixture", map[string][]byte{"fixture": bytes.Repeat([]byte{2}, 32)})
	if err != nil {
		t.Fatal(err)
	}
	id, attempt, owner := uuid.NewString(), uuid.NewString(), uuid.NewString()
	scope := Scope{Purpose: "supplier_request", ResourceID: attempt, OwnerID: owner}
	value := bytes.Repeat([]byte("r"), 32<<10)
	envelope, err := keys.Seal(id, scope, value)
	if err != nil {
		t.Fatal(err)
	}
	opened, err := keys.Open(id, scope, envelope)
	if err != nil || !bytes.Equal(opened, value) {
		t.Fatal("bounded native request lost", err)
	}
	clear(opened)
	if _, err = keys.Seal(id, scope, append(value, 'x')); err == nil {
		t.Fatal("unbounded native request accepted")
	}
	for _, wrong := range []Scope{
		{Purpose: "supplier_request", ResourceID: uuid.NewString(), OwnerID: owner},
		{Purpose: "supplier_request", ResourceID: attempt, OwnerID: uuid.NewString()},
		{Purpose: "supplier_input", ResourceID: attempt, OwnerID: owner},
		{Purpose: "supplier_error", ResourceID: attempt, OwnerID: owner},
		{Purpose: "supplier_delivery", ResourceID: attempt, OwnerID: owner},
	} {
		if _, err = keys.Open(id, wrong, envelope); err == nil {
			t.Fatal("request crossed attempt, owner or purpose scope")
		}
	}
	if _, err = keys.Open(uuid.NewString(), scope, envelope); err == nil {
		t.Fatal("request ciphertext moved to another bundle")
	}
	for _, purpose := range []string{"supplier_input", "game_access", "account_transfer", "chat_form"} {
		if _, err = keys.Seal(id, Scope{Purpose: purpose, ResourceID: attempt, OwnerID: owner}, value[:MaxBytes+1]); err == nil {
			t.Fatal("native request widened existing credential limit", purpose)
		}
	}
}
