package news

import (
	"encoding/json"
	"fmt"
	"slices"
	"strings"
	"testing"

	"github.com/santhosh-tekuri/jsonschema/v6"

	"github.com/arshia-rgh/BoosterPlus/backend/api"
)

func validDefinition() Definition {
	return Definition{Title: "Fixture guide", Slug: "fixture-guide", Kind: "guide", Summary: "Synthetic guide summary.", Author: "Fixture editor", Source: "Original synthetic text.", Reviewed: true, Blocks: []Block{{Kind: "paragraph", Text: "Synthetic editorial content."}}}
}
func TestDefinitionValidation(t *testing.T) {
	if issues := Validate(validDefinition(), true); len(issues) != 0 {
		t.Fatal(issues)
	}
	for name, mutate := range map[string]func(*Definition){
		"script URL":     func(d *Definition) { d.SourceURL = "javascript:alert(1)" },
		"credential URL": func(d *Definition) { d.SourceURL = "https://user:password@example.com" },
		"remote image":   func(d *Definition) { d.Asset = "https://example.com/image.png" },
		"unsafe slug":    func(d *Definition) { d.Slug = "../admin" },
		"unreviewed":     func(d *Definition) { d.Reviewed = false },
		"raw html block": func(d *Definition) { d.Blocks = []Block{{Kind: "html", Text: "<script>bad()</script>"}} },
		"unsafe link":    func(d *Definition) { d.Blocks = []Block{{Kind: "link", Text: "Open", URL: "data:text/html,unsafe"}} },
		"image attribution": func(d *Definition) {
			d.Blocks = []Block{{Kind: "image", URL: "/catalog-assets/test.webp", Alt: "Fixture"}}
		},
		"invalid heading": func(d *Definition) { d.Blocks = []Block{{Kind: "heading", Text: "Fixture", Level: 1}} },
		"uneven table": func(d *Definition) {
			d.Blocks = []Block{{Kind: "table", Text: "Caption", Headers: []string{"Column"}, Rows: [][]string{{"one", "two"}}}}
		},
		"hidden field": func(d *Definition) { d.Blocks = []Block{{Kind: "paragraph", Text: "Text", URL: "https://example.com"}} },
	} {
		t.Run(name, func(t *testing.T) {
			d := validDefinition()
			mutate(&d)
			if len(Validate(d, true)) == 0 {
				t.Fatal("unsafe publication accepted")
			}
		})
	}
	d := validDefinition()
	d.Reviewed = false
	d.Title = ""
	if len(Validate(d, false)) != 0 {
		t.Fatal("incomplete safe draft rejected")
	}
}

func TestImageRowsValidationAndPreciseRepairPaths(t *testing.T) {
	t.Parallel()
	image := InlineImage{URL: "/catalog-assets/test.webp", Alt: "Rank example", Source: "Original synthetic image", Caption: "After the match"}
	definition := func() Definition {
		d := validDefinition()
		d.Blocks = append(d.Blocks, Block{Kind: "gallery", Images: []InlineImage{image, image, image, image}}, Block{Kind: "paragraph", Text: "Next section"})
		return d
	}
	if issues := Validate(definition(), true); len(issues) != 0 {
		t.Fatal(issues)
	}
	for _, tc := range []struct {
		name, path string
		mutate     func(*Definition)
	}{
		{"fifth image", "blocks.1", func(d *Definition) { d.Blocks[1].Images = append(d.Blocks[1].Images, image) }},
		{"empty row", "blocks.1.images", func(d *Definition) { d.Blocks[1].Images = nil }},
		{"remote image", "blocks.1.images.2.url", func(d *Definition) { d.Blocks[1].Images[2].URL = "https://untrusted.example/remote.jpg" }},
		{"description", "blocks.1.images.2.alt", func(d *Definition) { d.Blocks[1].Images[2].Alt = "" }},
		{"rights", "blocks.1.images.2.source", func(d *Definition) { d.Blocks[1].Images[2].Source = "" }},
		{"caption bounds", "blocks.1.images.2.caption", func(d *Definition) { d.Blocks[1].Images[2].Caption = strings.Repeat("x", 1001) }},
		{"wrong kind", "blocks.1.images", func(d *Definition) { d.Blocks[1].Kind = "paragraph"; d.Blocks[1].Text = "Text" }},
	} {
		t.Run(tc.name, func(t *testing.T) {
			d := definition()
			tc.mutate(&d)
			if issues := Validate(d, true); !slices.ContainsFunc(issues, func(i Issue) bool { return i.Path == tc.path }) {
				t.Fatal(issues)
			}
		})
	}
	legacy := validDefinition()
	legacy.Blocks = append(legacy.Blocks, Block{Kind: "image", URL: image.URL, Alt: image.Alt, Source: image.Source})
	if issues := Validate(legacy, true); len(issues) != 0 {
		t.Fatal("legacy image changed", issues)
	}
}

func TestVideoBlocksValidationAndRepairPaths(t *testing.T) {
	t.Parallel()
	video := Block{Kind: "video", URL: "/api/v1/videos/0190b5d2-7c1a-7c4e-9a3b-5b8f0e6d2a20", Alt: "Ranked match highlights", Source: "Original PLAYORA recording", Text: "Final team fight"}
	definition := func() Definition {
		d := validDefinition()
		d.Blocks = append(d.Blocks, video)
		return d
	}
	if issues := Validate(definition(), true); len(issues) != 0 {
		t.Fatal(issues)
	}
	uncaptioned := definition()
	uncaptioned.Blocks[1].Text = ""
	if issues := Validate(uncaptioned, true); len(issues) != 0 {
		t.Fatal("optional caption required", issues)
	}
	for _, tc := range []struct {
		name, path string
		mutate     func(*Block)
	}{
		{"missing video", "blocks.1.url", func(b *Block) { b.URL = "" }},
		{"remote video", "blocks.1.url", func(b *Block) { b.URL = "https://untrusted.example/clip.mp4" }},
		{"artwork path", "blocks.1.url", func(b *Block) { b.URL = "/catalog-assets/test.webp" }},
		{"upper-case id", "blocks.1.url", func(b *Block) { b.URL = strings.ToUpper(b.URL) }},
		{"query suffix", "blocks.1.url", func(b *Block) { b.URL += "?download=1" }},
		{"private route", "blocks.1.url", func(b *Block) {
			b.URL = "/api/v1/media/videos/0190b5d2-7c1a-7c4e-9a3b-5b8f0e6d2a20/content"
		}},
		{"description", "blocks.1.alt", func(b *Block) { b.Alt = " " }},
		{"rights", "blocks.1.source", func(b *Block) { b.Source = "" }},
		{"caption bounds", "blocks.1.text", func(b *Block) { b.Text = strings.Repeat("x", 1001) }},
		{"foreign field", "blocks.1", func(b *Block) { b.Items = []string{"one"} }},
		{"gallery row", "blocks.1.images", func(b *Block) { b.Images = []InlineImage{{URL: "/catalog-assets/test.webp", Alt: "A", Source: "B"}} }},
	} {
		t.Run(tc.name, func(t *testing.T) {
			d := definition()
			tc.mutate(&d.Blocks[1])
			if issues := Validate(d, true); !slices.ContainsFunc(issues, func(i Issue) bool { return i.Path == tc.path }) {
				t.Fatal(issues)
			}
		})
	}
	paragraph := validDefinition()
	paragraph.Blocks = []Block{{Kind: "paragraph", Text: "Text", URL: video.URL}}
	if len(Validate(paragraph, true)) == 0 {
		t.Fatal("video URL accepted on a paragraph")
	}
}

func TestArticlesKeepAtMostFourVideos(t *testing.T) {
	t.Parallel()
	d := validDefinition()
	for i := range 5 {
		d.Blocks = append(d.Blocks, Block{Kind: "video", URL: fmt.Sprintf("/api/v1/videos/0190b5d2-7c1a-7c4e-9a3b-5b8f0e6d2a2%d", i), Alt: "Clip", Source: "Original recording"})
	}
	issues := Validate(d, true)
	if len(issues) != 1 || issues[0].Path != "blocks.5" {
		t.Fatal(issues)
	}
	d.Blocks = d.Blocks[:5]
	if issues = Validate(d, true); len(issues) != 0 {
		t.Fatal("four videos refused", issues)
	}
}

func TestVideoIDAcceptsOnlyThePublicVideoPath(t *testing.T) {
	t.Parallel()
	if id, ok := videoID("/api/v1/videos/0190b5d2-7c1a-7c4e-9a3b-5b8f0e6d2a20"); !ok || id != "0190b5d2-7c1a-7c4e-9a3b-5b8f0e6d2a20" {
		t.Fatal(id, ok)
	}
	for _, path := range []string{"", "/api/v1/videos/", "/api/v1/videos/../x", "api/v1/videos/0190b5d2-7c1a-7c4e-9a3b-5b8f0e6d2a20", "/api/v1/videos/0190b5d2-7c1a-7c4e-9a3b-5b8f0e6d2a20/"} {
		if _, ok := videoID(path); ok {
			t.Fatal("unexpected video path accepted:", path)
		}
	}
}

func TestVideoBlockMatchesContract(t *testing.T) {
	t.Parallel()
	var contract any
	if err := json.Unmarshal(api.Contract, &contract); err != nil {
		t.Fatal(err)
	}
	compiler := jsonschema.NewCompiler()
	if err := compiler.AddResource("contract.json", contract); err != nil {
		t.Fatal(err)
	}
	schema, err := compiler.Compile("contract.json#/components/schemas/ArticleBlock")
	if err != nil {
		t.Fatal(err)
	}
	encoded, err := json.Marshal(Block{Kind: "video", URL: "/api/v1/videos/0190b5d2-7c1a-7c4e-9a3b-5b8f0e6d2a20", Alt: "Ranked match highlights", Source: "Original PLAYORA recording"})
	if err != nil {
		t.Fatal(err)
	}
	var data any
	if err = json.Unmarshal(encoded, &data); err != nil {
		t.Fatal(err)
	}
	if err = schema.Validate(data); err != nil {
		t.Fatal(err)
	}
}
