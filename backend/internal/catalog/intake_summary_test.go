package catalog

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestIntakeSummaryMapsSkinTotalToIntegerField(t *testing.T) {
	t.Parallel()
	form := &IntakeForm{
		Name:   "Sell an account",
		Fields: []Field{{Key: "total", Label: "Total skins", Type: "integer", Stage: "order"}, {Key: "reason", Label: "Reason", Type: "short_text", Stage: "order"}},
	}
	issues := func(key string) []string {
		form.Summary = &IntakeSummary{SkinCount: key}
		found := []string{}
		validateIntake(form, nil, true, func(path, _ string) {
			if strings.HasPrefix(path, "intake.summary.") {
				found = append(found, path)
			}
		})
		return found
	}
	if got := issues("total"); len(got) != 0 {
		t.Fatal(got)
	}
	if got := issues(""); len(got) != 0 {
		t.Fatal("an unmapped total must stay valid", got)
	}
	for _, wrong := range []string{"reason", "missing"} {
		if got := issues(wrong); len(got) != 1 || got[0] != "intake.summary.skin_count" {
			t.Fatal(wrong, got)
		}
	}
}

// Stored releases must keep their exact JSON when no total is mapped.
func TestIntakeSummaryOmitsUnmappedSkinTotal(t *testing.T) {
	t.Parallel()
	raw, err := json.Marshal(IntakeSummary{HeroCount: "heroes"})
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(raw), "skin_count") {
		t.Fatal(string(raw))
	}
}
