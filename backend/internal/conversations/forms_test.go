package conversations

import (
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/orderstate"
)

func validForm() FormCreate {
	return FormCreate{RequestKey: uuid.NewString(), Mode: "request", Purpose: "information", Recipient: "customer", Title: "Details requested", Fields: []FormField{{Key: "notes", Label: "Notes", Kind: "multiline", Required: true, Secure: true}}, ExpiresAt: time.Now().Add(time.Hour)}
}
func TestFormValidationBoundsAndAnswerIsolation(t *testing.T) {
	in := validForm()
	if secure, err := validateForm(in, time.Now()); err != nil || !secure {
		t.Fatal(err)
	}
	ordinary, secrets, err := splitAnswers(append(in.Fields, FormField{Key: "region", Label: "Region", Kind: "select", Options: []string{"A", "B"}}), map[string]string{"notes": "line one\nline two", "region": "A"})
	if err != nil || ordinary["notes"] != "" || secrets["notes"] != "line one\nline two" || ordinary["region"] != "A" {
		t.Fatal("answer partition or multiline changed", err)
	}
	cases := []map[string]string{{}, {"notes": ""}, {"notes": "x", "unknown": "private"}, {"notes": strings.Repeat("x", 2001)}}
	for _, answers := range cases {
		if _, _, err = splitAnswers(in.Fields, answers); err == nil {
			t.Fatal("invalid response accepted")
		}
	}
	for _, change := range []func(*FormCreate){func(v *FormCreate) { v.Fields = append(v.Fields, v.Fields[0]) }, func(v *FormCreate) { v.Fields[0].Key = "invalid.key" }, func(v *FormCreate) { v.Fields[0].Kind = "html" }, func(v *FormCreate) { v.ExpiresAt = time.Now().Add(31 * 24 * time.Hour) }, func(v *FormCreate) { v.Answers = map[string]string{"notes": "unexpected"} }, func(v *FormCreate) { v.Purpose = "buyer_access"; v.Fields[0].Secure = false }} {
		v := validForm()
		change(&v)
		if _, err = validateForm(v, time.Now()); err == nil {
			t.Fatal("invalid definition accepted")
		}
	}
}

func TestMessageViewSidesAndSenderPrivacy(t *testing.T) {
	public := 4
	row := func(role, sender, label string) *ent.ConversationMessage {
		return &ent.ConversationMessage{SenderID: sender, SenderRole: role, SenderLabel: label, Sequence: 9, PublicSequence: &public}
	}
	for _, scenario := range []struct {
		name    string
		row     *ent.ConversationMessage
		admin   bool
		viewer  string
		mine    bool
		kind    string
		label   string
		showsID bool
	}{
		{"booster sees own", row(identity.RoleBooster, "booster", "Alex"), false, "booster", true, "booster", "Alex", false},
		{"booster sees support on the other side", row(identity.RoleAdmin, "admin", "Sam"), false, "booster", false, "support", orderstate.Support, false},
		{"customer never learns the administrator", row(identity.RoleOwner, "owner", "Sam"), false, "customer", false, "support", orderstate.Support, false},
		{"customer sees the booster", row(identity.RoleBooster, "booster", "Alex"), false, "customer", false, "booster", "Alex", false},
		{"customer sees own", row(identity.RoleCustomer, "customer", "Customer"), false, "customer", true, "customer", "Customer", false},
		{"admin sees another admin on the other side", row(identity.RoleAdmin, "other", "Sam"), true, "admin", false, "support", "Sam", true},
		{"admin sees own", row(identity.RoleAdmin, "admin", "Kim"), true, "admin", true, "support", "Kim", true},
		{"admin sees the booster on the other side", row(identity.RoleBooster, "booster", "Alex"), true, "admin", false, "booster", "Alex", true},
	} {
		got := messageView(scenario.row, scenario.admin, scenario.viewer)
		if got.Mine != scenario.mine || got.SenderKind != scenario.kind || got.SenderLabel != scenario.label || (got.SenderID != "") != scenario.showsID {
			t.Errorf("%s: %+v", scenario.name, got)
		}
		if !scenario.admin && (got.Sequence != public || (got.SenderKind != "customer" && got.SenderRole != "staff")) {
			t.Errorf("%s: private sequence or role reached a non-staff viewer: %+v", scenario.name, got)
		}
	}
}
