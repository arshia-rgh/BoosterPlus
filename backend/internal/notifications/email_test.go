package notifications

import (
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/emailtemplate"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/sitecontent"
)

func TestActivityMessagesUseSpecificSafeCopyAndPortalLinks(t *testing.T) {
	t.Parallel()
	copyText := sitecontent.Notifications{ActivitySubject: "New activity on PLAYORA", ActivityIntro: "There is an update in your PLAYORA account.", Footer: "Synthetic footer"}
	for _, scenario := range []struct{ kind, action, path, title string }{
		{"order_customer", "payment_verified", "/orders/", "Payment confirmed"},
		{"order_customer", "refund_confirmed", "/orders/", "Refund transfer confirmed"},
		{"order_staff", "", "/booster/orders/", "Your assigned order has an update"},
		{"order_staff", "pay_proposed", "/booster/orders/", "You have a new pay offer"},
		{"order_staff", "pay_released", "/booster/orders/", "Your pay was released"},
		{"order_staff", "hold", "/booster/orders/", "PLAYORA support paused your order"},
		{"order_staff", "return_completion", "/booster/orders/", "More work is needed on your order"},
		{"order_staff", "approve_completion", "/booster/orders/", "Your work was approved"},
		{"order_customer", emailtemplate.GameIDsNeeded, "/orders/", "Add your game IDs so work can start"},
		{"order_admin", "pay_declined", "/admin/orders/", "Booster declined the pay"},
		{"conversation_staff", "", "/admin/support/", "Your support workspace has an update"},
		{"submission_seller", "seller_payout_confirmed", "/sell/", "Seller payout confirmed"},
	} {
		href, ok := path(scenario.kind, "synthetic-id")
		if !ok {
			t.Fatal("missing route")
		}
		message := activityMessage("recipient@example.test", "https://playora.example.test", href, scenario.kind, scenario.action, "", copyText)
		if message.Subject != scenario.title+" | PLAYORA" || !strings.Contains(message.View.ActionURL, scenario.path) || !strings.Contains(message.Body, "Synthetic footer") {
			t.Fatalf("incorrect %s message", scenario.kind)
		}
		if _, err := emailtemplate.Render(message.Subject, message.Body, message.View); err != nil {
			t.Fatal(err)
		}
	}
}

func TestReviewedCopyCannotRemoveEventOrPreferenceInstructions(t *testing.T) {
	t.Parallel()
	message := activityMessage("recipient@example.test", "https://playora.example.test", "/orders/id", "order_customer", "refund_updated", "", sitecontent.Notifications{ActivitySubject: "Approved subject", ActivityIntro: "<script>synthetic</script>", Footer: "Approved footer"})
	if message.Subject != "Approved subject" || !strings.Contains(message.Body, "does not yet mean") || !strings.Contains(message.Body, "preferences") {
		t.Fatal("mandatory copy changed")
	}
	html, err := emailtemplate.Render(message.Subject, message.Body, message.View)
	if err != nil || strings.Contains(html, "<script>") || !strings.Contains(html, "&lt;script&gt;") {
		t.Fatal("reviewed plain copy became executable", err)
	}
}

func TestStaffEmailsFollowConfiguredPortalOrigins(t *testing.T) {
	for _, split := range []bool{false, true} {
		cfg := identity.Config{Key: []byte("synthetic-authentication-key-123"), ProxyKey: strings.Repeat("synthetic-proxy", 4), PublicOrigin: "https://playora.example"}
		if split {
			cfg.AdminPublicOrigin, cfg.BoosterPublicOrigin = "https://admin.playora.example", "https://booster.playora.example"
		}
		auth, err := identity.New(ent.NewClient(), cfg, nil, nil)
		if err != nil {
			t.Fatal(err)
		}
		s := &Store{auth: auth, origin: cfg.PublicOrigin}
		for _, scenario := range []struct{ kind, origin, href string }{
			{"order_staff", "https://booster.playora.example", "/orders/synthetic-id"},
			{"booking_staff", "https://booster.playora.example", "/orders/synthetic-id"},
			{"coordination_booster", "https://booster.playora.example", "/support/synthetic-id"},
			{"conversation_staff", "https://admin.playora.example", "/support/synthetic-id"},
			{"order_admin", "https://admin.playora.example", "/orders/synthetic-id"},
			{"order_customer", "https://playora.example", "/orders/synthetic-id"},
		} {
			href, ok := path(scenario.kind, "synthetic-id")
			if !ok {
				t.Fatal("unknown notification")
			}
			origin, destination, err := s.emailDestination(scenario.kind, href)
			if err != nil {
				t.Fatal(err)
			}
			want := scenario.origin + scenario.href
			if !split {
				want = cfg.PublicOrigin + href
			}
			message := activityMessage("synthetic@example.test", origin, destination, scenario.kind, "", "", sitecontent.Notifications{})
			if message.View.ActionURL != want || !strings.Contains(message.Body, want) {
				t.Fatalf("wrong %s email destination: %s", scenario.kind, message.View.ActionURL)
			}
			if _, err = emailtemplate.Render(message.Subject, message.Body, message.View); err != nil {
				t.Fatal("portal email failed rendering", err)
			}
		}
		if _, _, err := s.emailDestination("conversation_staff", "//evil.example"); err == nil {
			t.Fatal("untrusted notification href accepted")
		}
	}
}

func TestFixedNoticeLabelsCoverEveryKindAndNeverLeakDetails(t *testing.T) {
	t.Parallel()
	for _, scenario := range []struct{ kind, action, want string }{
		{"order_admin", "pay_accepted", "Booster accepted the pay"},
		{"order_admin", "pay_declined", "Booster declined the pay"},
		{"order_admin", "submit_completion", "Work sent for your approval"},
		{"order_admin", "hold", "Booster put an order on hold"},
		{"order_admin", emailtemplate.AccessFormAnswered, "Customer answered the sign-in form"},
		{"order_admin", "session_proposed", "Customer suggested a play time"},
		{"order_staff", "session_confirm", "Your play session was confirmed"},
		{"order_admin", "unknown", "An order needs your review"},
		{"order_staff", "assigned", "You have a new order"},
		{"order_staff", "pay_proposed", "You have a new pay offer"},
		{"order_staff", "pay_released", "Your pay was released"},
		{"order_staff", "unknown", "Your assigned order was updated"},
		{"order_customer", "pay_released", "Order updated"},
	} {
		if got := emailtemplate.Label(scenario.kind, scenario.action); got != scenario.want {
			t.Errorf("%s/%s: got %q", scenario.kind, scenario.action, got)
		}
	}
	for _, portal := range []identity.Portal{identity.PortalCustomer, identity.PortalBooster, identity.PortalAdmin} {
		for _, kind := range portalKinds(portal) {
			if _, ok := path(kind, "synthetic-id"); !ok || emailtemplate.Label(kind, "") == "New activity" {
				t.Errorf("%s has no route or label", kind)
			}
		}
	}
	if slices.Contains(portalKinds(identity.PortalCustomer), orderAdminKind) || slices.Contains(portalKinds(identity.PortalBooster), orderAdminKind) {
		t.Fatal("administrator notices reached another portal")
	}
}

// Card #557: session times use the customer's saved zone, or UTC.
func TestSessionTimeUsesSavedZoneOrUTC(t *testing.T) {
	t.Parallel()
	at := time.Date(2026, 12, 15, 18, 30, 0, 0, time.UTC)
	for zone, want := range map[string]string{
		"":              "Session time: Tuesday 15 December 2026, 18:30 UTC",
		"Asia/Tokyo":    "Session time: Wednesday 16 December 2026, 03:30 Asia/Tokyo",
		"Europe/London": "Session time: Tuesday 15 December 2026, 18:30 Europe/London",
		"Local":         "Session time: Tuesday 15 December 2026, 18:30 UTC",
		"Mars/Base":     "Session time: Tuesday 15 December 2026, 18:30 UTC",
	} {
		if got := sessionTime(at, zone); got != want {
			t.Errorf("%q: got %q", zone, got)
		}
	}
	message := activityMessage("synthetic@example.test", "https://playora.example.test", "/orders/id", "booking_customer", "", sessionTime(at, "Asia/Tokyo"), sitecontent.Notifications{})
	if !strings.Contains(message.Body, "required preparation.\n\nSession time: Wednesday 16 December 2026, 03:30 Asia/Tokyo") {
		t.Fatal("session time missing from the email body", message.Body)
	}
}
