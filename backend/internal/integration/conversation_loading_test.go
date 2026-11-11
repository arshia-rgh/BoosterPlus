//go:build integration

package integration

import (
	"fmt"
	"reflect"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"entgo.io/ent/dialect"
	entsql "entgo.io/ent/dialect/sql"
	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/conversation"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/conversationmessage"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/conversationread"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/communication"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/conversations"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/orders"
)

type unreadQueryCounts struct {
	reads, aggregates atomic.Int64
}

func (q *unreadQueryCounts) reset() {
	q.reads.Store(0)
	q.aggregates.Store(0)
}

func countedUnreadStores(t *testing.T, f *orderFixture) (*ent.Client, *conversations.Store, *orders.Store, *unreadQueryCounts) {
	t.Helper()
	counts := new(unreadQueryCounts)
	client := ent.NewClient(ent.Driver(entsql.OpenDB(dialect.MySQL, f.auth.db)), ent.Debug(), ent.Log(func(args ...any) {
		// Observe only SQL shape/count, never print arguments or message data.
		if len(args) != 1 {
			return
		}
		query, ok := args[0].(string)
		if !ok || !strings.Contains(query, ".Query") {
			return
		}
		counts.reads.Add(1)
		query = strings.ToLower(query)
		if strings.Contains(query, "conversation_messages") && strings.Contains(query, "count(") && strings.Contains(query, "min(") {
			counts.aggregates.Add(1)
		}
	}))
	clock := func() time.Time { return time.Unix(f.auth.clock.Load(), 0) }
	auth, err := identity.New(client, f.auth.cfg, clock, nil)
	if err != nil {
		t.Fatal(err)
	}
	return client, conversations.New(client, auth, clock), orders.New(client, auth, clock), counts
}

type unreadFixtureCounts struct {
	public, staff communication.UnreadSummary
}

func seedUnreadPageThread(t *testing.T, f *orderFixture, staffID string, index int) (string, unreadFixtureCounts) {
	t.Helper()
	ctx, client := t.Context(), f.auth.client
	now := time.Unix(f.auth.clock.Load(), 0).Add(-time.Duration(index) * time.Second)
	subject := fmt.Sprintf("Synthetic unread page %02d", index)
	if index == 0 {
		subject = "Boosting coordination and proof"
	}
	row, err := client.Conversation.Create().SetUserID(f.buyer.User.ID).SetKind(conversation.KindPresales).
		SetSubject(subject).SetRequestKey(uuid.NewString()).SetRequestHash("synthetic-unread-page").SetCreatedBy(f.buyer.User.ID).
		SetAssignedTo(f.admin.User.ID).SetVersion(9).SetPublicVersion(7).SetUpdatedAt(now).SetPublicUpdatedAt(now).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	sequence, publicSequence := 0, 0
	message := func(sender string, internal bool) {
		t.Helper()
		sequence++
		visibility, role := conversationmessage.VisibilityPublic, identity.RoleAdmin
		if sender == f.buyer.User.ID {
			role = identity.RoleCustomer
		}
		if internal {
			visibility = conversationmessage.VisibilityInternal
		} else {
			publicSequence++
		}
		create := client.ConversationMessage.Create().SetConversationID(row.ID).SetSenderID(sender).
			SetSenderRole(role).SetSenderLabel("Synthetic sender").SetVisibility(visibility).SetSequence(sequence).
			SetBody("Synthetic unread fixture").SetRequestKey(uuid.NewString()).SetRequestHash("synthetic-unread-message")
		if !internal {
			create.SetPublicSequence(publicSequence)
		}
		if _, e := create.Save(ctx); e != nil {
			t.Fatal(e)
		}
	}
	mark := func(user string, audience conversationread.Audience, at int) {
		t.Helper()
		if _, e := client.ConversationRead.Create().SetConversationID(row.ID).SetUserID(user).SetAudience(audience).SetSequence(at).Save(ctx); e != nil {
			t.Fatal(e)
		}
	}
	want := unreadFixtureCounts{}
	switch index % 6 {
	case 0: // Empty conversation, with no marker or aggregate group.
	case 1: // A customer's own outgoing message is incoming for staff.
		message(f.buyer.User.ID, false)
		want.staff = communication.UnreadSummary{Count: 1, FirstSequence: 1}
	case 2: // An internal note is visible only to other staff.
		message(staffID, true)
		want.staff = communication.UnreadSummary{Count: 1, FirstSequence: 1}
	case 3: // No marker: both incoming public messages are unread.
		message(f.admin.User.ID, false)
		message(f.admin.User.ID, false)
		want.public = communication.UnreadSummary{Count: 2, FirstSequence: 1}
	case 4: // Different audience sequences/markers and interleaved own messages.
		message(f.admin.User.ID, true)  // Staff 1.
		message(f.buyer.User.ID, false) // Staff 2, public 1.
		message(f.admin.User.ID, false) // Staff 3, public 2.
		message(staffID, true)          // Staff 4.
		message(f.admin.User.ID, false) // Staff 5, public 3.
		message(f.buyer.User.ID, false) // Staff 6, public 4.
		mark(f.buyer.User.ID, conversationread.AudiencePublic, 2)
		mark(f.admin.User.ID, conversationread.AudienceStaff, 2)
		// Other-audience and other-reader markers must not suppress these reads.
		mark(f.buyer.User.ID, conversationread.AudienceStaff, 99)
		mark(f.admin.User.ID, conversationread.AudiencePublic, 99)
		mark(f.other.User.ID, conversationread.AudiencePublic, 99)
		want.public = communication.UnreadSummary{Count: 1, FirstSequence: 3}
		want.staff = communication.UnreadSummary{Count: 2, FirstSequence: 4}
	case 5: // All incoming public messages were already read.
		message(f.admin.User.ID, false)
		message(f.admin.User.ID, false)
		mark(f.buyer.User.ID, conversationread.AudiencePublic, 2)
	}
	if _, err = client.Conversation.UpdateOneID(row.ID).SetSequence(sequence).SetPublicSequence(publicSequence).Save(ctx); err != nil {
		t.Fatal(err)
	}
	return row.ID, want
}

func TestConversationListsBatchUnreadAndPreserveAudienceParity(t *testing.T) {
	f := orderDB(t)
	ctx := t.Context()
	_, secondStaff := f.auth.staffLogin(t, "unread-second-staff@example.test", identity.RoleAdmin)
	ids, expected := []string{}, map[string]unreadFixtureCounts{}
	for index := range 51 {
		id, want := seedUnreadPageThread(t, f, secondStaff.User.ID, index)
		ids, expected[id] = append(ids, id), want
	}
	foreign, err := supportStore(f).Create(ctx, f.other, false, conversations.CreateInput{RequestKey: uuid.NewString(), Kind: "presales", Subject: "Foreign unread fixture"})
	if err != nil {
		t.Fatal(err)
	}
	if _, err = supportStore(f).Send(ctx, f.admin, foreign.ID, true, conversations.SendInput{RequestKey: uuid.NewString(), Visibility: "public", Body: "Foreign synthetic reply"}); err != nil {
		t.Fatal(err)
	}
	client, store, overviewStore, counts := countedUnreadStores(t, f)
	for _, staff := range []bool{false, true} {
		principal, input := f.buyer, conversations.ListFilters{}
		if staff {
			principal, input.Customer = f.admin, f.buyer.User.ID
		}
		counts.reset()
		page, e := store.List(ctx, principal, staff, input)
		if e != nil || len(page.Conversations) != 50 || page.Next == "" || counts.aggregates.Load() != 1 {
			t.Fatalf("50-row audience %v: rows=%d aggregates=%d error=%v", staff, len(page.Conversations), counts.aggregates.Load(), e)
		}
		fullReads := counts.reads.Load()
		for _, view := range page.Conversations {
			want, exists := expected[view.ID]
			if !exists {
				t.Fatal("foreign conversation entered the authorized page")
			}
			unread := want.public
			if staff {
				unread = want.staff
			}
			if view.Unread != unread.Count || view.FirstUnreadSequence != unread.FirstSequence {
				t.Fatalf("audience %v: unread=%d/%d want=%+v", staff, view.Unread, view.FirstUnreadSequence, unread)
			}
			detail, getErr := store.Get(ctx, principal, view.ID, staff)
			if getErr != nil || !reflect.DeepEqual(view, detail) {
				t.Fatal("page/detail projection differs", getErr)
			}
		}
		if page.Conversations[0].Subject != "Order chat and proof" {
			t.Fatal("legacy subject compatibility changed")
		}
		counts.reset()
		singleInput := input
		singleInput.Search = ids[0]
		single, e := store.List(ctx, principal, staff, singleInput)
		if e != nil || len(single.Conversations) != 1 || counts.aggregates.Load() != 1 || counts.reads.Load() != fullReads {
			t.Fatalf("per-row reads returned: 50=%d 1=%d aggregates=%d error=%v", fullReads, counts.reads.Load(), counts.aggregates.Load(), e)
		}
		t.Logf("audience staff=%v: one and fifty rows each use %d total reads and one unread aggregate", staff, fullReads)
		counts.reset()
		singleInput.Search = uuid.NewString()
		empty, e := store.List(ctx, principal, staff, singleInput)
		if e != nil || len(empty.Conversations) != 0 || counts.aggregates.Load() != 0 {
			t.Fatal("empty page queried unread messages", e)
		}
		input.After = page.Next
		last, e := store.List(ctx, principal, staff, input)
		if e != nil || len(last.Conversations) != 1 || last.Next != "" || last.Conversations[0].ID != ids[50] {
			t.Fatal("page boundary changed", e)
		}
		input.After, input.Unread = "", "true"
		filtered, e := store.List(ctx, principal, staff, input)
		wantRows := 0
		for _, want := range expected {
			if (!staff && want.public.Count > 0) || (staff && want.staff.Count > 0) {
				wantRows++
			}
		}
		if e != nil || len(filtered.Conversations) != wantRows || filtered.Next != "" {
			t.Fatal("audience unread filter or pre-pagination membership changed", e)
		}
		for _, view := range filtered.Conversations {
			want, exists := expected[view.ID]
			if !exists || (!staff && want.public.Count == 0) || (staff && want.staff.Count == 0) {
				t.Fatal("unread filter admitted a foreign or read conversation")
			}
		}
	}
	counts.reset()
	if result, e := communication.UnreadBatch(ctx, client, nil, f.buyer.User.ID, false); e != nil || len(result) != 0 || counts.reads.Load() != 0 {
		t.Fatal("empty batch must not query", e)
	}
	counts.reset()
	hidden, err := store.List(ctx, f.buyer, false, conversations.ListFilters{Search: foreign.ID})
	if err != nil || len(hidden.Conversations) != 0 || counts.aggregates.Load() != 0 {
		t.Fatal("foreign conversation entered unread hydration", err)
	}
	unread, err := store.List(ctx, f.buyer, false, conversations.ListFilters{Unread: "true"})
	if err != nil || len(unread.Conversations) <= 5 {
		t.Fatal("unread fixture or filtering failed", err)
	}
	for _, view := range unread.Conversations {
		if expected[view.ID].public.Count == 0 {
			t.Fatal("unread filter admitted read or staff-only conversation")
		}
	}
	counts.reset()
	overview, err := overviewStore.AccountOverview(ctx, f.buyer)
	if err != nil || len(overview.Messages) != 5 || !overview.MoreMessages || counts.aggregates.Load() != 1 {
		t.Fatalf("overview batch: rows=%d more=%v aggregates=%d error=%v", len(overview.Messages), overview.MoreMessages, counts.aggregates.Load(), err)
	}
	for i, view := range overview.Messages {
		if view.ID != unread.Conversations[i].ID || view.Unread != expected[view.ID].public.Count {
			t.Fatal("overview differs from audience-scoped unread page")
		}
	}
	if _, err = f.auth.client.ConversationRead.Delete().Where(conversationread.UserIDEQ(f.buyer.User.ID), conversationread.AudienceEQ(conversationread.AudiencePublic)).Exec(ctx); err != nil {
		t.Fatal(err)
	}
	for _, id := range ids {
		if _, err = f.auth.client.ConversationRead.Create().SetConversationID(id).SetUserID(f.buyer.User.ID).SetAudience(conversationread.AudiencePublic).SetSequence(99).Save(ctx); err != nil {
			t.Fatal(err)
		}
	}
	counts.reset()
	overview, err = overviewStore.AccountOverview(ctx, f.buyer)
	if err != nil || len(overview.Messages) != 0 || overview.MoreMessages || counts.aggregates.Load() != 0 {
		t.Fatal("read overview queried messages or retained stale counts", err)
	}
	other, err := overviewStore.AccountOverview(ctx, f.other)
	if err != nil || len(other.Messages) != 1 || other.Messages[0].ID != foreign.ID || other.Messages[0].Unread != 1 || other.MoreMessages {
		t.Fatal("reader-specific markers crossed account boundary", err)
	}
}
