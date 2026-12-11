//go:build integration

package integration

import (
	"encoding/json"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/conversationmessage"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/conversations"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

// Card #526: staff see who sent each message; customers and boosters keep the stored labels.
func TestStaffSeeSenderNamesWhileOthersKeepLabels(t *testing.T) {
	f := fulfillmentDB(t)
	ctx := t.Context()
	chat := supportStore(f.orderFixture)
	v := f.assign(t, f.paid(t, "solo"))
	thread, err := chat.OpenCoordination(ctx, f.admin, v.OrderID, v.Version)
	if err != nil {
		t.Fatal(err)
	}
	names := map[string]string{f.buyer.User.ID: "Synthetic Buyer Name", f.booster.User.ID: "Synthetic Booster Name", f.admin.User.ID: "Synthetic Admin Name"}
	for id, name := range names {
		if err = f.auth.client.User.UpdateOneID(id).SetDisplayName(name).Exec(ctx); err != nil {
			t.Fatal(err)
		}
	}
	send := func(p *identity.Principal, admin bool, body string) conversations.Message {
		t.Helper()
		m, e := chat.Send(ctx, p, thread.ID, admin, conversations.SendInput{RequestKey: uuid.NewString(), Body: body, Visibility: "public"})
		if e != nil {
			t.Fatal(e)
		}
		return m
	}
	support := send(f.admin, true, "Synthetic support reply")
	if support.SenderLabel != names[f.admin.User.ID] || !support.Mine {
		t.Fatal("staff send result kept the generic label", support)
	}
	customer := send(f.buyer, false, "Synthetic customer question")
	booster := send(f.booster, false, "Synthetic booster update")
	staffLabels := func() map[string]conversations.Message {
		t.Helper()
		page, e := chat.Messages(ctx, f.admin, thread.ID, true, 0)
		history, he := chat.History(ctx, f.admin, thread.ID, true, 0)
		if e != nil || he != nil || len(page.Messages) != len(history.Messages) {
			t.Fatal("staff page and history differ", e, he, len(page.Messages), len(history.Messages))
		}
		out := map[string]conversations.Message{}
		for i, m := range page.Messages {
			if history.Messages[i].SenderLabel != m.SenderLabel {
				t.Fatal("history and page disagree", m, history.Messages[i])
			}
			out[m.ID] = m
		}
		return out
	}
	got := staffLabels()
	for id, want := range map[string]string{support.ID: names[f.admin.User.ID], customer.ID: names[f.buyer.User.ID], booster.ID: names[f.booster.User.ID]} {
		if got[id].SenderLabel != want || got[id].SenderID == "" {
			t.Fatalf("staff label for %s: %+v, want %q", id, got[id], want)
		}
	}
	if got[customer.ID].SenderKind != "customer" || got[booster.ID].SenderKind != "booster" || got[support.ID].SenderKind != "support" {
		t.Fatal("roles changed", got)
	}

	// Customer and booster responses are unchanged and carry no staff-only identity.
	customerPage, err := chat.Messages(ctx, f.buyer, thread.ID, false, 0)
	if err != nil {
		t.Fatal(err)
	}
	boosterPage, err := chat.History(ctx, f.booster, thread.ID, false, 0)
	if err != nil {
		t.Fatal(err)
	}
	customerSend := send(f.buyer, false, "Synthetic second question")
	boosterSend := send(f.booster, false, "Synthetic second update")
	for viewer, page := range map[string]conversations.Messages{"customer": customerPage, "booster": boosterPage, "sends": {Messages: []conversations.Message{customerSend, boosterSend}}} {
		raw, e := json.Marshal(page)
		if e != nil {
			t.Fatal(e)
		}
		body := string(raw)
		for _, private := range []string{names[f.admin.User.ID], names[f.booster.User.ID], names[f.buyer.User.ID], f.admin.User.ID, f.booster.User.ID, f.buyer.User.ID, "sender_id", "@"} {
			if strings.Contains(body, private) {
				t.Fatalf("%s response leaked %q: %s", viewer, private, body)
			}
		}
		for _, m := range page.Messages {
			want := map[string]string{"support": "PLAYORA support", "booster": "Synthetic booster", "customer": "Customer"}[m.SenderKind]
			if m.SenderLabel != want {
				t.Fatalf("%s saw %q for a %s message, want the stored label %q", viewer, m.SenderLabel, m.SenderKind, want)
			}
		}
	}

	// Nameless, erased and missing senders fall back safely, never to an e-mail address.
	if err = f.auth.client.User.UpdateOneID(f.buyer.User.ID).SetDisplayName("").Exec(ctx); err != nil {
		t.Fatal(err)
	}
	if err = f.auth.client.User.UpdateOneID(f.booster.User.ID).SetDisplayName("").SetDeletedAt(time.Now()).Exec(ctx); err != nil {
		t.Fatal(err)
	}
	ghost, err := f.auth.client.ConversationMessage.Create().SetConversationID(thread.ID).SetSenderID(uuid.NewString()).SetSenderRole("customer").SetSenderLabel("Customer").SetVisibility(conversationmessage.VisibilityInternal).SetSequence(1000).SetRequestKey(uuid.NewString()).SetRequestHash(strings.Repeat("0", 64)).SetBody("Synthetic orphan").SetCreatedAt(time.Now()).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	got = staffLabels()
	if got[customer.ID].SenderLabel != "Customer" || got[booster.ID].SenderLabel != "Removed account" || got[ghost.ID].SenderLabel != "Customer" {
		t.Fatal("fallback labels", got[customer.ID], got[booster.ID], got[ghost.ID])
	}
	for _, m := range got {
		if strings.Contains(m.SenderLabel, "@") {
			t.Fatal("staff label fell back to an e-mail address", m)
		}
	}
}
