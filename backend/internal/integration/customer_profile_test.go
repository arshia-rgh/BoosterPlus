//go:build integration

package integration

import (
	"encoding/json"
	"errors"
	"net/http"
	"slices"
	"strings"
	"testing"

	"github.com/google/uuid"
	"github.com/santhosh-tekuri/jsonschema/v6"

	"github.com/arshia-rgh/BoosterPlus/backend/api"
	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/authaudit"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/conversations"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

// Card #527: the staff customer profile reads one customer account, audits
// the read, refuses customers and boosters, and returns no secret fields.
func TestStaffCustomerProfileIsStaffOnlyAuditedAndSecretFree(t *testing.T) {
	f := orderDB(t)
	ctx := t.Context()
	buyerToken, signedIn := f.auth.login(t, "profile-customer@example.test")
	customer := signedIn.User
	var err error
	if _, err = f.auth.client.User.UpdateOne(customer).SetDisplayName("  Profile   Customer ").Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err = f.auth.client.AuthIdentity.Create().SetID(uuid.NewString()).SetUserID(customer.ID).SetPortal("customer").SetProvider("google").SetSubject("synthetic-google-subject").SetCreatedAt(customer.CreatedAt).Save(ctx); err != nil {
		t.Fatal(err)
	}
	_, pendingBooster := f.auth.staffLogin(t, "profile-booster@example.test", identity.RoleBooster)
	_, _, boosterToken, booster := f.auth.enrollToken(t, pendingBooster)
	_, pendingAdmin := f.auth.staffLogin(t, "profile-admin@example.test", identity.RoleAdmin)
	_, _, adminToken, admin := f.auth.enrollToken(t, pendingAdmin)

	profile, err := f.auth.service.CustomerProfile(ctx, admin, customer.ID)
	if err != nil || profile.ID != customer.ID || profile.Portal != "customer" || !slices.Equal(profile.SignInMethods, []string{"email", "google"}) || profile.CreatedAt.IsZero() {
		t.Fatal("staff profile read", profile, err)
	}
	audited, err := f.auth.client.AuthAudit.Query().Where(authaudit.ActorIDEQ(admin.User.ID), authaudit.ActionEQ("users.profile_read"), authaudit.TargetIDEQ(customer.ID)).Count(ctx)
	if err != nil || audited != 1 {
		t.Fatal("profile read was not audited", audited, err)
	}
	for name, p := range map[string]*identity.Principal{"customer": signedIn, "booster": booster} {
		if _, err = f.auth.service.CustomerProfile(ctx, p, customer.ID); !errors.Is(err, identity.ErrForbidden) {
			t.Fatal(name+" read a staff customer profile", err)
		}
	}
	// Only customer accounts have a profile: staff and boosters are not found.
	for _, id := range []string{admin.User.ID, booster.User.ID, uuid.NewString()} {
		if _, err = f.auth.service.CustomerProfile(ctx, admin, id); !ent.IsNotFound(err) {
			t.Fatal("non-customer profile", err)
		}
	}

	server := mediaServer(t, f.auth)
	path := "/api/v1/admin/customers/" + customer.ID
	staff := newPortalClient(t, server, identity.PortalAdmin, adminToken)
	read := staff.do(http.MethodGet, path, nil, "", nil)
	if read.status != http.StatusOK || read.header.Get("Cache-Control") != "no-store" {
		t.Fatal("staff HTTP profile", read.status, string(read.body))
	}
	var contract, value any
	if err = json.Unmarshal(api.Contract, &contract); err != nil {
		t.Fatal(err)
	}
	compiler := jsonschema.NewCompiler()
	if err = compiler.AddResource("contract.json", contract); err != nil {
		t.Fatal(err)
	}
	schema, err := compiler.Compile("contract.json#/components/schemas/CustomerProfile")
	if err != nil {
		t.Fatal(err)
	}
	if err = json.Unmarshal(read.body, &value); err != nil {
		t.Fatal(err)
	}
	if err = schema.Validate(value); err != nil {
		t.Fatal(err)
	}
	body := strings.ToLower(string(read.body))
	for _, secret := range []string{"synthetic-google-subject", "mfa_secret", "recovery", "token", "auth_version", "subject"} {
		if strings.Contains(body, secret) {
			t.Fatal("profile response carries a secret field", secret)
		}
	}
	for name, client := range map[string]*portalClient{
		"customer": newPortalClient(t, server, identity.PortalCustomer, buyerToken),
		"booster":  newPortalClient(t, server, identity.PortalBooster, boosterToken),
	} {
		got := client.do(http.MethodGet, path, nil, "", nil)
		// Another portal's session is no admin session: unauthenticated here,
		// while the service itself refuses those principals (403) above.
		if got.status != http.StatusUnauthorized {
			t.Fatal(name+" reached the staff profile API", got.status)
		}
		if strings.Contains(string(got.body), customer.Email) {
			t.Fatal(name + " refusal leaked the customer")
		}
	}
}

// Card #527: staff order records and threads name their customer for the
// profile link; customer reads never carry it.
func TestStaffRecordsNameTheirCustomer(t *testing.T) {
	f := orderDB(t)
	ctx := t.Context()
	if _, err := f.auth.client.User.UpdateOneID(f.buyer.User.ID).SetDisplayName("Record  Buyer").Save(ctx); err != nil {
		t.Fatal(err)
	}
	detail := f.create(t, "custom")
	staffOrder, err := f.store.Get(ctx, f.admin, detail.Order.ID, true)
	if err != nil || staffOrder.Buyer == nil || staffOrder.Buyer.ID != f.buyer.User.ID || staffOrder.Buyer.Name != "Record Buyer" {
		t.Fatal("staff order record customer", staffOrder.Buyer, err)
	}
	ownOrder, err := f.store.Get(ctx, f.buyer, detail.Order.ID, false)
	if err != nil || ownOrder.Buyer != nil {
		t.Fatal("customer order read carried the staff customer reference", err)
	}
	store := supportStore(f)
	thread, err := store.Create(ctx, f.buyer, false, conversations.CreateInput{RequestKey: uuid.NewString(), Kind: "presales", Subject: "Profile link fixture"})
	if err != nil {
		t.Fatal(err)
	}
	if thread.CustomerID != "" || thread.CustomerName != "" {
		t.Fatal("customer thread view carried staff customer fields")
	}
	staffThread, err := store.Get(ctx, f.admin, thread.ID, true)
	if err != nil || staffThread.CustomerID != f.buyer.User.ID || staffThread.CustomerName != "Record Buyer" {
		t.Fatal("staff thread customer", staffThread.CustomerID, staffThread.CustomerName, err)
	}
	listed, err := store.List(ctx, f.admin, true, conversations.ListFilters{Customer: f.buyer.User.ID})
	if err != nil || len(listed.Conversations) != 1 || listed.Conversations[0].CustomerID != "" || listed.Conversations[0].CustomerName != "" {
		t.Fatal("staff list carried the single-thread customer reference", err)
	}
	// A thread staff open themselves is owned by staff: it names no customer.
	staffOwned, err := store.Create(ctx, f.admin, true, conversations.CreateInput{RequestKey: uuid.NewString(), Kind: "presales", Subject: "Staff-owned fixture"})
	if err != nil {
		t.Fatal(err)
	}
	if staffOwned.CustomerID != "" || staffOwned.CustomerName != "" {
		t.Fatal("staff-owned thread named a customer", staffOwned.CustomerID)
	}
	own, err := store.List(ctx, f.buyer, false, conversations.ListFilters{})
	if err != nil || len(own.Conversations) != 1 || own.Conversations[0].CustomerID != "" {
		t.Fatal("customer list carried staff customer fields", err)
	}
}
