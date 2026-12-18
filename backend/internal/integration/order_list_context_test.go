//go:build integration

package integration

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/conversation"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/conversationmessage"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/conversationread"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/conversations"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/orders"
)

func TestOrderListAcceptedPriceAndPrivateUnread(t *testing.T) {
	f := orderDB(t)
	ctx := t.Context()
	pack := f.create(t, "package")
	custom := f.create(t, "custom")
	thread, err := f.auth.client.Conversation.Create().SetUserID(f.buyer.User.ID).SetOrderID(pack.Order.ID).
		SetKind(conversation.KindOrder).SetSubject("Private customer conversation").SetCreatedBy(f.buyer.User.ID).
		SetRequestKey(uuid.NewString()).SetRequestHash("synthetic-list-context").SetSequence(7).SetPublicSequence(0).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	list := func() orders.Listing {
		result, readErr := f.store.List(ctx, f.buyer, false, "", "", "")
		if readErr != nil {
			t.Fatal(readErr)
		}
		return result
	}
	// Card #566: the count beside the flag is the reader's unread incoming messages.
	check := func(want int) {
		result := list()
		if len(result.Orders) != 2 {
			t.Fatal("incorrect owned order count")
		}
		for _, row := range result.Orders {
			if row.Unread == nil || row.UnreadCount == nil {
				t.Fatal("unread availability missing")
			}
			if row.ID == pack.Order.ID {
				if *row.Unread != (want > 0) || *row.UnreadCount != want || row.AcceptedPrice == nil || row.AcceptedPrice.AmountMinor != "1234" || row.AcceptedPrice.Currency != "USD" {
					t.Fatal("accepted amount or audience-specific unread mismatch")
				}
			} else if row.ID != custom.Order.ID || row.AcceptedPrice != nil || *row.Unread || *row.UnreadCount != 0 {
				t.Fatal("an unaccepted request cannot acquire a payable total")
			}
		}
		raw, marshalErr := json.Marshal(result)
		if marshalErr != nil {
			t.Fatal(marshalErr)
		}
		for _, forbidden := range []string{"ordinary customer note", "Private customer conversation", "sender", "payment_state", "request_hash"} {
			if strings.Contains(string(raw), forbidden) {
				t.Fatal("private detail leaked into list")
			}
		}
	}
	check(0)
	chat := supportStore(f)
	for _, principal := range []*identity.Principal{f.buyer, f.admin} {
		if _, err = chat.Send(ctx, principal, thread.ID, principal == f.admin, conversations.SendInput{RequestKey: uuid.NewString(), Body: "ordinary customer note", Visibility: "public"}); err != nil {
			t.Fatal(err)
		}
	}
	// The buyer's own message never counts; the staff reply does.
	check(1)
	if record, recordErr := f.store.Get(ctx, f.buyer, pack.Order.ID, false); recordErr != nil || record.Order.UnreadCount == nil || *record.Order.UnreadCount != 1 ||
		record.Order.UnreadSharedCount == nil || *record.Order.UnreadSharedCount != 0 {
		t.Fatal("the record must count the order thread's unread reply, none of it in the shared chat", recordErr)
	}
	// Card #649: a reply in the order's shared chat counts in the total and in
	// the shared part, so Messages can lead the customer to that channel.
	shared, err := f.auth.client.Conversation.Create().SetUserID(f.buyer.User.ID).SetKind(conversation.KindFulfillment).
		SetFulfillmentOrderID(pack.Order.ID).SetBoosterShared(true).SetSubject("Synthetic coordination").SetCreatedBy(f.admin.User.ID).
		SetRequestKey(uuid.NewString()).SetRequestHash("synthetic-shared-unread").SetSequence(2).SetPublicSequence(2).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	for sequence := 1; sequence <= 2; sequence++ {
		if _, err = f.auth.client.ConversationMessage.Create().SetConversationID(shared.ID).SetSenderID(f.admin.User.ID).
			SetSenderRole("administrator").SetSenderLabel("PLAYORA support").SetVisibility(conversationmessage.VisibilityPublic).
			SetSequence(sequence).SetPublicSequence(sequence).SetBody("Synthetic shared reply").SetRequestKey(uuid.NewString()).SetRequestHash("synthetic-shared-message").Save(ctx); err != nil {
			t.Fatal(err)
		}
	}
	if record, recordErr := f.store.Get(ctx, f.buyer, pack.Order.ID, false); recordErr != nil || record.Order.UnreadCount == nil || *record.Order.UnreadCount != 3 ||
		record.Order.UnreadSharedCount == nil || *record.Order.UnreadSharedCount != 2 {
		t.Fatal("the record must say how many unread replies are in the shared chat", recordErr)
	}
	check(3)
	if _, err = f.auth.client.ConversationRead.Create().SetConversationID(shared.ID).SetUserID(f.buyer.User.ID).SetAudience(conversationread.AudiencePublic).SetSequence(2).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err = f.auth.client.ConversationRead.Create().SetConversationID(thread.ID).SetUserID(f.buyer.User.ID).SetAudience(conversationread.AudiencePublic).SetSequence(2).Save(ctx); err != nil {
		t.Fatal(err)
	}
	check(0)
	staff, err := f.store.List(ctx, f.admin, true, "", "", pack.Order.ID)
	if err != nil || len(staff.Orders) != 1 || staff.Orders[0].Unread == nil || !*staff.Orders[0].Unread || staff.Orders[0].UnreadCount == nil || *staff.Orders[0].UnreadCount != 1 {
		t.Fatal("staff must use its own reader and sequence")
	}
	linked, err := f.auth.client.Conversation.Create().SetUserID(f.buyer.User.ID).SetLinkedOrderID(custom.Order.ID).
		SetKind(conversation.KindPresales).SetSubject("Private linked support").SetCreatedBy(f.buyer.User.ID).
		SetRequestKey(uuid.NewString()).SetRequestHash("synthetic-linked-list-context").Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = chat.Send(ctx, f.admin, linked.ID, true, conversations.SendInput{RequestKey: uuid.NewString(), Body: "Synthetic incoming linked reply", Visibility: "public"}); err != nil {
		t.Fatal(err)
	}
	// Card #649: the customer's row counts only threads the record's Messages
	// tab opens, like the record, so a linked pre-sales thread (read in the
	// Messages inbox) leaves both at zero; the staff row still counts it.
	for _, row := range list().Orders {
		if row.ID == custom.Order.ID && (row.Unread == nil || *row.Unread || row.UnreadCount == nil || *row.UnreadCount != 0 || row.AcceptedPrice != nil) {
			t.Fatal("a linked pre-sales thread must not count on the customer's row or invent an accepted price")
		}
	}
	if _, err = chat.Send(ctx, f.buyer, linked.ID, false, conversations.SendInput{RequestKey: uuid.NewString(), Body: "Synthetic linked customer note", Visibility: "public"}); err != nil {
		t.Fatal(err)
	}
	if staffLinked, staffErr := f.store.List(ctx, f.admin, true, "", "", custom.Order.ID); staffErr != nil || len(staffLinked.Orders) != 1 || staffLinked.Orders[0].UnreadCount == nil || *staffLinked.Orders[0].UnreadCount != 1 {
		t.Fatal("the staff row must still count a linked thread's unread customer message", staffErr)
	}
	record, err := f.store.Get(ctx, f.buyer, custom.Order.ID, false)
	if err != nil || record.Order.UnreadCount == nil || *record.Order.UnreadCount != 0 {
		t.Fatal("record unread count missing or wrong", err)
	}
	if staffRecord, staffErr := f.store.Get(ctx, f.admin, custom.Order.ID, true); staffErr != nil || staffRecord.Order.UnreadCount != nil {
		t.Fatal("the staff record must not carry the customer's unread count", staffErr)
	}
	other, err := f.store.List(ctx, f.other, false, "", "", pack.Order.ID)
	if err != nil || len(other.Orders) != 0 {
		t.Fatal("another customer must not see accepted prices or unread state")
	}
	if _, err = f.auth.client.User.UpdateOneID(f.buyer.User.ID).SetSuspended(true).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err = f.store.List(ctx, f.buyer, false, "", "", ""); err == nil {
		t.Fatal("stale suspended principal retained list access")
	}
}
