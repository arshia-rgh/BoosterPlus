package resale

import "testing"

func TestProductsDiffer(t *testing.T) {
	heroes, same, more := 10, 10, 11
	saved := Product{Title: "Account", HeroCount: &heroes}
	for name, test := range map[string]struct {
		public Product
		want   bool
	}{
		"same values":            {Product{Title: "Account", HeroCount: &same, Attributes: []Attribute{}, MediaIDs: []string{}}, false},
		"another title":          {Product{Title: "Better account", HeroCount: &same}, true},
		"another count":          {Product{Title: "Account", HeroCount: &more}, true},
		"another characteristic": {Product{Title: "Account", HeroCount: &same, Attributes: []Attribute{{Label: "Server", Value: "EU"}}}, true},
	} {
		if got, err := productsDiffer(saved, test.public); err != nil || got != test.want {
			t.Errorf("%s: got %v, %v", name, got, err)
		}
	}
}
