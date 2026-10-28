package news

import (
	"strings"
	"testing"
)

func TestMissingEditorialDefaults(t *testing.T) {
	for _, tc := range []struct{ title, want string }{
		{"MLBB: New Hero & Guide!", "mlbb-new-hero-guide"},
		{"2026 Patch Notes", "article-2026-patch-notes"},
		{"راهنمای بازی", "article-fixture-id"},
		{"   ", ""},
		{strings.Repeat("word ", 30), strings.TrimRight(strings.Repeat("word-", 20), "-")},
	} {
		t.Run(tc.title, func(t *testing.T) {
			d := defaults(Definition{Title: tc.title, Reviewed: true}, "fixture-id")
			if d.Slug != tc.want || d.Author != "PLAYORA Editorial Team" || d.Reviewed {
				t.Fatal("missing values or review not handled", d)
			}
		})
	}
	d := validDefinition()
	d.Title = "Changed title"
	if got := defaults(d, "fixture-id"); got.Slug != d.Slug || got.Author != d.Author || !got.Reviewed {
		t.Fatal("supplied values or existing review changed", got)
	}
}

func TestPublicationFieldErrors(t *testing.T) {
	for _, tc := range []struct {
		name, path, message string
		change              func(*Definition)
	}{
		{"author limit", "author", "120 characters or fewer (currently 121)", func(d *Definition) { d.Author = strings.Repeat("界", 121) }},
		{"source empty", "source", "Enter sources and rights", func(d *Definition) { d.Source = " \n " }},
		{"source limit", "source", "1000 characters or fewer", func(d *Definition) { d.Source = strings.Repeat("x", 1001) }},
		{"hidden controls", "author", "unsupported characters", func(d *Definition) { d.Author = "Team\x00" }},
		{"cover description", "asset_alt", "Enter cover image description", func(d *Definition) { d.Asset = "/catalog-assets/test.webp"; d.AssetSource = "Original artwork" }},
		{"cover rights", "asset_source", "Enter cover image attribution / rights", func(d *Definition) { d.Asset = "/catalog-assets/test.webp"; d.AssetAlt = "A fixture" }},
		{"cover description limit", "asset_alt", "300 characters or fewer", func(d *Definition) {
			d.Asset = "/catalog-assets/test.webp"
			d.AssetAlt = strings.Repeat("x", 301)
			d.AssetSource = "Original"
		}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			d := validDefinition()
			tc.change(&d)
			issues := Validate(d, true)
			if len(issues) != 1 || issues[0].Path != tc.path || !strings.Contains(issues[0].Message, tc.message) {
				t.Fatal(issues)
			}
		})
	}
}
