package resale

import (
	"encoding/json"
	"slices"
	"testing"

	"github.com/santhosh-tekuri/jsonschema/v6"

	"github.com/arshia-rgh/BoosterPlus/backend/api"
	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountlisting"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/media"
)

const (
	thumbnailFixture = "0190b5d2-7c1a-7c4e-9a3b-5b8f0e6d2a10"
	videoFixture     = "0190b5d2-7c1a-7c4e-9a3b-5b8f0e6d2a20"
)

func pictureFixtures(n int) []string {
	ids := []string{"0190b5d2-7c1a-7c4e-9a3b-5b8f0e6d2a11", "0190b5d2-7c1a-7c4e-9a3b-5b8f0e6d2a12", "0190b5d2-7c1a-7c4e-9a3b-5b8f0e6d2a13", "0190b5d2-7c1a-7c4e-9a3b-5b8f0e6d2a14", "0190b5d2-7c1a-7c4e-9a3b-5b8f0e6d2a15"}
	return slices.Clone(ids[:n])
}

func hasIssue(issues []catalog.Issue, path, message string) bool {
	return slices.ContainsFunc(issues, func(issue catalog.Issue) bool {
		return issue.Path == path && (message == "" || issue.Message == message)
	})
}

func TestListingMediaAcceptsStaffBuiltMedia(t *testing.T) {
	t.Parallel()
	for name, product := range map[string]Product{
		"no media":             {},
		"thumbnail only":       {ThumbnailID: thumbnailFixture},
		"thumbnail and video":  {ThumbnailID: thumbnailFixture, VideoID: videoFixture},
		"four pictures":        {ThumbnailID: thumbnailFixture, PictureIDs: pictureFixtures(4), VideoID: videoFixture},
		"empty legacy gallery": {ThumbnailID: thumbnailFixture, MediaIDs: []string{}},
	} {
		if issues := listingMediaIssues(product); len(issues) != 0 {
			t.Fatal(name, issues)
		}
	}
}

func TestListingMediaRejectsInvalidCombinations(t *testing.T) {
	t.Parallel()
	for _, tc := range []struct {
		name, path, message string
		product             Product
	}{
		{"pictures need a thumbnail", "product.thumbnail_id", "Add a card picture.", Product{PictureIDs: pictureFixtures(1)}},
		{"video needs a thumbnail", "product.thumbnail_id", "Add a card picture.", Product{VideoID: videoFixture}},
		{"fifth picture", "product.picture_ids", "Keep up to 4 pictures.", Product{ThumbnailID: thumbnailFixture, PictureIDs: pictureFixtures(5)}},
		{"thumbnail repeated as picture", "product.picture_ids", "", Product{ThumbnailID: thumbnailFixture, PictureIDs: []string{thumbnailFixture}}},
		{"repeated picture", "product.picture_ids", "", Product{ThumbnailID: thumbnailFixture, PictureIDs: append(pictureFixtures(1), pictureFixtures(1)...)}},
		{"invalid picture", "product.picture_ids", "", Product{ThumbnailID: thumbnailFixture, PictureIDs: []string{"clean/picture"}}},
		{"upper-case thumbnail", "product.thumbnail_id", "", Product{ThumbnailID: "0190B5D2-7C1A-7C4E-9A3B-5B8F0E6D2A10"}},
		{"invalid video", "product.video_id", "", Product{ThumbnailID: thumbnailFixture, VideoID: "/api/v1/videos/x"}},
		{"legacy gallery with new media", "product.media_ids", "", Product{ThumbnailID: thumbnailFixture, MediaIDs: pictureFixtures(1)}},
		{"legacy cover with new media", "product.media_ids", "", Product{ThumbnailID: thumbnailFixture, CoverMediaID: thumbnailFixture}},
		{"legacy gallery with video", "product.media_ids", "", Product{ThumbnailID: thumbnailFixture, VideoID: videoFixture, MediaIDs: pictureFixtures(2), CoverMediaID: pictureFixtures(1)[0]}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if issues := listingMediaIssues(tc.product); !hasIssue(issues, tc.path, tc.message) {
				t.Fatal(issues)
			}
			if issues := productIssues(tc.product); !hasIssue(issues, tc.path, tc.message) {
				t.Fatal("product validation omits the media issue", issues)
			}
		})
	}
}

func TestLegacyGalleryValidationIsUnchanged(t *testing.T) {
	t.Parallel()
	legacy := Product{MediaIDs: pictureFixtures(2), CoverMediaID: pictureFixtures(2)[1]}
	if issues := listingMediaIssues(legacy); len(issues) != 0 {
		t.Fatal("earlier gallery treated as new media", issues)
	}
	for _, issue := range productIssues(legacy) {
		if issue.Path == "product.media_ids" || issue.Path == "product.cover_media_id" {
			t.Fatal("valid earlier gallery refused", issue)
		}
	}
	if newMedia(legacy) {
		t.Fatal("earlier gallery classified as staff-built media")
	}
}

func TestListingMediaIssuesBlockListingImages(t *testing.T) {
	t.Parallel()
	for name, product := range map[string]Product{
		"missing thumbnail": {PictureIDs: pictureFixtures(1)},
		"too many pictures": {ThumbnailID: thumbnailFixture, PictureIDs: pictureFixtures(5)},
		"invalid video":     {ThumbnailID: thumbnailFixture, VideoID: "video"},
		"mixed galleries":   {ThumbnailID: thumbnailFixture, MediaIDs: pictureFixtures(1)},
	} {
		if !slices.Contains(listingFieldBlockers(product), "listing_images") {
			t.Fatal(name, "does not report listing_images")
		}
	}
}

func TestListingMediaShapesMatchContract(t *testing.T) {
	t.Parallel()
	var contract any
	if err := json.Unmarshal(api.Contract, &contract); err != nil {
		t.Fatal(err)
	}
	compiler := jsonschema.NewCompiler()
	if err := compiler.AddResource("contract.json", contract); err != nil {
		t.Fatal(err)
	}
	check := func(name string, value any) error {
		schema, err := compiler.Compile("contract.json#/components/schemas/" + name)
		if err != nil {
			t.Fatal(err)
		}
		encoded, err := json.Marshal(value)
		if err != nil {
			t.Fatal(err)
		}
		var data any
		if err = json.Unmarshal(encoded, &data); err != nil {
			t.Fatal(err)
		}
		return schema.Validate(data)
	}
	id := "00000000-0000-4000-8000-000000020201"
	draft := playoraDraft("PLAYORA account")
	draft.ThumbnailID, draft.PictureIDs, draft.VideoID = thumbnailFixture, pictureFixtures(4), videoFixture
	data, err := document(draft)
	if err != nil {
		t.Fatal(err)
	}
	staff, err := listingView(&ent.AccountListing{ID: id, Origin: accountlisting.OriginPlayora, Version: 1, State: "draft", Draft: data})
	if err != nil {
		t.Fatal(err)
	}
	staff.Video = &VideoSummary{ID: videoFixture, State: "ready", DurationMS: 12000, Width: 1920, Height: 1080, VideoCodec: "avc1"}
	public := playoraDraft("PLAYORA account")
	public.MediaIDs = []string{}
	listing := PublicListing{ID: id, ReleaseID: id, Game: "Mobile Legends", Slug: "mobile-legends", State: "published", Product: public,
		Images: []string{"/api/v1/accounts/" + id + "/images/0?release=" + id, "/api/v1/accounts/" + id + "/images/1?release=" + id}, Thumbnail: true,
		Video: &media.PublicVideo{URL: media.VideoPath(videoFixture)}}
	for name, value := range map[string]any{"AccountInventoryItem": staff, "AccountListing": listing, "AccountListingInput": ListingInput{Version: 1, Product: draft, PublicReviewed: true}} {
		if err := check(name, value); err != nil {
			t.Fatal(name, err)
		}
	}
	tooMany := draft
	tooMany.PictureIDs = pictureFixtures(5)
	foreign := listing
	foreign.Video = &media.PublicVideo{URL: "/api/v1/media/videos/" + videoFixture + "/content"}
	missing := *staff.Video
	missing.State = "processing"
	for name, value := range map[string]any{
		"AccountProduct":      tooMany,
		"AccountListing":      foreign,
		"ListingVideoSummary": missing,
	} {
		if check(name, value) == nil {
			t.Fatal("contract accepted invalid", name)
		}
	}
}
