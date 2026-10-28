//go:build integration

package integration

import (
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/news"
)

func TestArticleDefaultsPersistWithoutChangingPublishedHistory(t *testing.T) {
	f := orderDB(t)
	s := articleStore(f)
	d := articleDefinition()
	d.Slug, d.Author = "", ""
	row, err := s.Create(t.Context(), f.admin, f.game.ID, d)
	if err != nil {
		t.Fatal(err)
	}
	if row.Definition.Slug != "synthetic-guide" || row.Definition.Author != "PLAYORA Editorial Team" || row.Definition.Reviewed || row.CurrentRevision != "" {
		t.Fatal("unsafe defaults", row)
	}
	if _, err = s.Change(t.Context(), f.admin, row.ID, "publish", news.Change{Version: row.Version, RevisionID: row.RevisionID}); err == nil {
		t.Fatal("defaulting bypassed review")
	}
	d = row.Definition
	d.Reviewed = true
	row, err = s.Save(t.Context(), f.admin, row.ID, row.Version, d)
	if err != nil {
		t.Fatal(err)
	}
	row, err = s.Change(t.Context(), f.admin, row.ID, "publish", news.Change{Version: row.Version, RevisionID: row.RevisionID})
	if err != nil {
		t.Fatal(err)
	}
	published := row.CurrentRevision
	d.Title = "Different working title"
	d.Author = "Named author"
	d.Reviewed = false
	row, err = s.Save(t.Context(), f.admin, row.ID, row.Version, d)
	if err != nil {
		t.Fatal(err)
	}
	if row.Definition.Slug != "synthetic-guide" || row.Definition.Author != "Named author" || row.CurrentRevision != published {
		t.Fatal("existing values changed", row)
	}
	d.Slug, d.Author = "", ""
	row, err = s.Save(t.Context(), f.admin, row.ID, row.Version, d)
	if err != nil {
		t.Fatal(err)
	}
	if row.Definition.Slug != "different-working-title" || row.Definition.Author != "PLAYORA Editorial Team" || row.CurrentRevision != published {
		t.Fatal("missing saved defaults", row)
	}
	history, err := s.Preview(t.Context(), f.admin, row.ID, published)
	if err != nil || history.Title != "Synthetic guide" || history.Slug != "synthetic-guide" {
		t.Fatal("history changed", history, err)
	}
}
