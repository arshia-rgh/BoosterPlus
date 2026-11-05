package resale

import (
	"slices"
	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
)

func TestAccountSummaryValidationAndSnapshots(t *testing.T) {
	t.Parallel()
	heroes, skins := 125, 412
	p := Product{HeroCount: &heroes, SkinCount: &skins, SellingPoint: "Rare collector skins with a versatile roster.", SkinCollection: &catalog.CosmeticCollection{Groups: []catalog.CosmeticGroup{{Category: "Collector", Count: "2", Names: []string{"Aldous", "Yu Zhong"}}}}}
	for _, issue := range productIssues(p) {
		if slices.Contains([]string{"product.hero_count", "product.skin_count", "product.selling_point", "product.skin_collection"}, issue.Path) {
			t.Fatal(issue)
		}
	}
	saved, err := document(p)
	if err != nil {
		t.Fatal(err)
	}
	p.HeroCount = nil
	p.SkinCount = nil
	p.SkinCollection.Groups[0].Names[0] = "changed draft"
	decoded, err := decode[Product](saved)
	if err != nil {
		t.Fatal(err)
	}
	if decoded.HeroCount == nil || *decoded.HeroCount != 125 || decoded.SkinCount == nil || *decoded.SkinCount != 412 || decoded.SkinCollection.Groups[0].Names[0] != "Aldous" {
		t.Fatal("summary snapshot changed")
	}
	legacy, err := decode[Product](map[string]any{"title": "Historical listing"})
	if err != nil || legacy.HeroCount != nil || legacy.SkinCount != nil || legacy.SkinCollection != nil || legacy.SellingPoint != "" {
		t.Fatal("invented legacy facts")
	}
	negative := -1
	decoded.HeroCount = &negative
	decoded.SkinCount = &negative
	decoded.SkinCollection.Groups[0].Count = "3"
	issues := productIssues(decoded)
	for _, path := range []string{"product.hero_count", "product.skin_count", "product.skin_collection.groups.0.count"} {
		if !slices.ContainsFunc(issues, func(i catalog.Issue) bool { return i.Path == path }) {
			t.Fatal("missing repair path", path, issues)
		}
	}
}

// The account-wide total is its own fact: groups are a partial breakdown, so
// it may exceed them but can never be lower than the skins they name.
func TestSkinTotalIsIndependentFromSkinGroups(t *testing.T) {
	t.Parallel()
	groups := &catalog.CosmeticCollection{Groups: []catalog.CosmeticGroup{{Category: "Collector", Count: "2", Names: []string{"Aldous", "Yu Zhong"}}}}
	for _, total := range []int{2, 3, 412, 10000} {
		p := Product{SkinCount: &total, SkinCollection: groups}
		for _, issue := range productIssues(p) {
			if strings.HasPrefix(issue.Path, "product.skin_") {
				t.Fatal(total, issue)
			}
		}
	}
	for _, p := range []Product{{SkinCount: new(int)}, {SkinCount: new(int), SkinCollection: &catalog.CosmeticCollection{Groups: []catalog.CosmeticGroup{}}}, {SkinCollection: groups}} {
		for _, issue := range productIssues(p) {
			if strings.HasPrefix(issue.Path, "product.skin_") {
				t.Fatal(p, issue)
			}
		}
	}
	lower := 1
	if !slices.ContainsFunc(productIssues(Product{SkinCount: &lower, SkinCollection: groups}), func(i catalog.Issue) bool {
		return i.Path == "product.skin_count" && strings.Contains(i.Message, "2 skins")
	}) {
		t.Fatal("accepted a total lower than the named skins")
	}
	for _, total := range []int{-1, 10001} {
		p := Product{SkinCount: &total}
		if !slices.ContainsFunc(productIssues(p), func(i catalog.Issue) bool { return i.Path == "product.skin_count" }) {
			t.Fatal("accepted out-of-range total", total)
		}
	}
}
