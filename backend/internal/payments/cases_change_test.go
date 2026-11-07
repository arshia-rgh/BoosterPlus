package payments

import "testing"

func TestCaseNoteOnlyFillsAnEmptyCustomerAccept(t *testing.T) {
	for _, test := range []struct {
		name, action string
		admin        bool
		note, want   string
	}{
		{"empty accept", "accept", false, "", acceptedNote},
		{"blank accept", "accept", false, "  \n", acceptedNote},
		{"typed accept is kept", "accept", false, "I accept, thank you.", "I accept, thank you."},
		{"short typed accept is kept for validation", "accept", false, "ok", "ok"},
		{"reply keeps its minimum", "reply", false, "", ""},
		{"appeal keeps its minimum", "appeal", false, "", ""},
		{"staff accept is not filled", "accept", true, "", ""},
		{"finalize is not filled", "finalize", true, "", ""},
		{"decide is not filled", "decide", true, "", ""},
	} {
		t.Run(test.name, func(t *testing.T) {
			if got := caseNote(test.action, test.admin, test.note); got != test.want {
				t.Fatalf("caseNote = %q, want %q", got, test.want)
			}
		})
	}
	if !validText(acceptedNote, 10, 2000) {
		t.Fatal("the stored accept note must pass the case note rule")
	}
}
