package news

import "strings"

// defaults only fills missing editorial values on a new saved revision. It
// never rewrites supplied URLs, credits, or historical/public revisions.
func defaults(d Definition, id string) Definition {
	changed := false
	if strings.TrimSpace(d.Author) == "" {
		d.Author = "PLAYORA Editorial Team"
		changed = true
	}
	if strings.TrimSpace(d.Slug) == "" && strings.TrimSpace(d.Title) != "" {
		var slug strings.Builder
		separator := false
		for _, r := range strings.ToLower(d.Title) {
			if r >= 'a' && r <= 'z' || r >= '0' && r <= '9' {
				if separator && slug.Len() > 0 {
					slug.WriteByte('-')
				}
				slug.WriteRune(r)
				separator = false
			} else {
				separator = true
			}
		}
		d.Slug = slug.String()
		if d.Slug == "" {
			d.Slug = "article-" + id
		} else if d.Slug[0] >= '0' && d.Slug[0] <= '9' {
			d.Slug = "article-" + d.Slug
		}
		if len(d.Slug) > 100 {
			d.Slug = d.Slug[:100]
		}
		d.Slug = strings.TrimRight(d.Slug, "-")
		changed = true
	}
	if changed {
		d.Reviewed = false
	}
	return d
}
