package reviews

import (
	"encoding/json"
	"errors"
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/review"
)

func TestPublicProjectionRejectsUnpublishedRows(t *testing.T) {
	now := time.Now()
	for _, row := range []*ent.Review{{State: review.StatePending, PublishedAt: &now}, {State: review.StateHidden, PublishedAt: &now}, {State: review.StatePublished}} {
		if _, err := publicView(row, nil, nil); !errors.Is(err, ErrConflict) {
			t.Fatal("unpublished or inconsistent row exposed", err)
		}
	}
}

func TestPublicReviewShowsChoiceLabels(t *testing.T) {
	now := time.Now()
	object := func(text string) map[string]any {
		var value map[string]any
		if err := json.Unmarshal([]byte(text), &value); err != nil {
			t.Fatal(err)
		}
		return value
	}
	item, err := publicView(&ent.Review{
		State: review.StatePublished, PublishedAt: &now,
		Answers: object(`{"speed":"as_expected","again":["yes_soon","yes_later"],"finished":true}`),
		Policy: object(`{"release_id":"r","policy":{"content":"Policy","rules":[],"fields":[
			{"key":"speed","label":"Speed","type":"select","reference":"speeds"},
			{"key":"again","label":"Again","type":"multiselect","options":[{"key":"yes_soon","label":"Soon"},{"key":"yes_later","label":"Later"}]},
			{"key":"finished","label":"Finished","type":"boolean"}]},
			"references":[{"key":"speeds","options":[{"key":"as_expected","label":"As expected"}]}]}`),
	}, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	got, err := json.Marshal(item.Feedback)
	if err != nil {
		t.Fatal(err)
	}
	if want := `[{"label":"Speed","value":"As expected"},{"label":"Again","value":["Soon","Later"]},{"label":"Finished","value":true}]`; string(got) != want {
		t.Fatalf("feedback = %s, want %s", got, want)
	}
}
