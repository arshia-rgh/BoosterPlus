package news

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/artwork"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/media"
)

func checkImage(ctx context.Context, c *ent.Client, path, purpose, field string) error {
	err := artwork.Check(ctx, c, path, purpose)
	if errors.Is(err, media.ErrInvalid) {
		return &Invalid{[]Issue{{field, "Upload and check artwork for this placement before saving or publishing."}}}
	}
	return err
}

// checkVideo requires an existing news-purpose staff video, ready for
// publication, and records its first reference in the editorial transaction.
func checkVideo(ctx context.Context, tx *ent.Tx, path, field string, ready bool, now time.Time) error {
	id, ok := videoID(path)
	if !ok {
		return &Invalid{[]Issue{{field, "Upload a video for this block."}}}
	}
	_, err := media.ReferenceStaffVideo(ctx, tx, id, media.PurposeNews, ready, now)
	switch {
	case errors.Is(err, media.ErrInvalid):
		return &Invalid{[]Issue{{field, "Upload a news video for this block before saving or publishing."}}}
	case errors.Is(err, media.ErrConflict) && ready:
		return &Invalid{[]Issue{{field, "This video isn't ready to publish. Wait until checking finishes or replace it."}}}
	case errors.Is(err, media.ErrConflict):
		return &Invalid{[]Issue{{field, "This video is no longer available. Replace it."}}}
	}
	return err
}

// checkArtwork checks every referenced image and video; ready is required for
// publication, while saving accepts a video that is still processing.
func checkArtwork(ctx context.Context, tx *ent.Tx, value Definition, ready bool, now time.Time) error {
	c := tx.Client()
	if err := checkImage(ctx, c, value.Asset, "cover", "asset"); err != nil {
		return err
	}
	for i, b := range value.Blocks {
		if b.Kind == "image" {
			if err := checkImage(ctx, c, b.URL, "inline", fmt.Sprintf("blocks.%d", i)); err != nil {
				return err
			}
		}
		if b.Kind == "video" {
			if err := checkVideo(ctx, tx, b.URL, fmt.Sprintf("blocks.%d.url", i), ready, now); err != nil {
				return err
			}
		}
		if b.Kind == "gallery" {
			for j, image := range b.Images {
				if err := checkImage(ctx, c, image.URL, "inline", fmt.Sprintf("blocks.%d.images.%d.url", i, j)); err != nil {
					return err
				}
			}
		}
	}
	return nil
}
