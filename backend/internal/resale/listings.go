package resale

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"strconv"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/availabilityevents"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountlisting"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountlistingrelease"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountreservation"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/mediafile"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/mediavideo"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/moneytransfer"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/media"
)

// ListingInput explicitly confirms review of public content and images before publication.
type ListingInput struct {
	Version        int     `json:"version"`
	Product        Product `json:"product"`
	PublicReviewed bool    `json:"public_reviewed"`
}

// ListingView is a private editing projection; publication uses PublicListing instead.
// Seller provenance is empty for PLAYORA-created listings.
type ListingView struct {
	ID           string  `json:"id"`
	SubmissionID string  `json:"submission_id"`
	OfferID      string  `json:"offer_id"`
	Origin       string  `json:"origin"`
	Ownership    string  `json:"ownership"`
	Version      int     `json:"version"`
	State        string  `json:"state"`
	Game         string  `json:"game"`
	Slug         string  `json:"slug"`
	Draft        Product `json:"draft"`
	ReleaseID    string  `json:"release_id"`
	// SellerPayoutConfirmed is set only for buy-first rows: PLAYORA owns the
	// account by agreement, but resale waits for the confirmed purchase payment.
	SellerPayoutConfirmed *bool `json:"seller_payout_confirmed,omitempty"`
	// Blockers are listing-scoped readiness facts for PLAYORA-created rows,
	// which have no seller selling progress. The inventory list sets only
	// "game_unavailable", on any published row whose game sells no accounts now.
	Blockers []string `json:"blockers,omitempty"`
	// UnpublishedChanges tells staff that a published row's saved draft differs
	// from what buyers see. Only the single reads and changes set it.
	UnpublishedChanges bool `json:"unpublished_changes,omitempty"`
	// Video is the processing state of the draft's listing video, if any.
	Video *VideoSummary `json:"video,omitempty"`
}

// VideoSummary is the staff editing state of a referenced listing video; it
// never carries storage keys, checksums or scanner details.
type VideoSummary struct {
	ID         string `json:"id"`
	State      string `json:"state"`
	DurationMS int64  `json:"duration_ms"`
	Width      int    `json:"width"`
	Height     int    `json:"height"`
	VideoCodec string `json:"video_codec"`
	// Size lets staff editors warn about videos too heavy to stream.
	Size int64 `json:"size"`
}

// draftVideo reads the draft video's processing facts without applying media rules.
// A reference without a row is reported as "missing" so staff can replace it.
func draftVideo(ctx context.Context, tx *ent.Tx, id string) (*VideoSummary, error) {
	if id == "" {
		return nil, nil
	}
	row, err := tx.MediaVideo.Query().Where(mediavideo.IDEQ(id)).Only(ctx)
	if ent.IsNotFound(err) {
		return &VideoSummary{ID: id, State: "missing"}, nil
	}
	if err != nil {
		return nil, err
	}
	return &VideoSummary{ID: row.ID, State: string(row.State), DurationMS: row.DurationMs, Width: row.Width, Height: row.Height, VideoCodec: row.VideoCodec, Size: row.Size}, nil
}

func listingView(row *ent.AccountListing) (ListingView, error) {
	data, err := decode[Product](row.Draft)
	if data.Attributes == nil {
		data.Attributes = []Attribute{}
	}
	if data.MediaIDs == nil {
		data.MediaIDs = []string{}
	}
	value := func(v *string) string {
		if v == nil {
			return ""
		}
		return *v
	}
	return ListingView{ID: row.ID, SubmissionID: value(row.SubmissionID), OfferID: value(row.OfferID), Origin: string(row.Origin), Ownership: Ownership(row.Origin),
		Version: row.Version, State: row.State, Game: row.GameName, Slug: row.Slug, Draft: data, ReleaseID: row.CurrentRelease}, err
}

// CreateListing permits one reviewed inventory unit per accepted seller submission.
func (s *Store) CreateListing(ctx context.Context, p *identity.Principal, offerID string) (ListingView, error) {
	if !validID(offerID) {
		return ListingView{}, ErrInvalid
	}
	var result ListingView
	err := s.auth.AuthorizedTransaction(ctx, p, "admin", true, func(tx *ent.Tx, current *identity.Principal) error {
		offer, e := tx.SellerOffer.Get(ctx, offerID)
		if e != nil {
			return e
		}
		if offer.State != "accepted" {
			return ErrConflict
		}
		old, e := tx.AccountListing.Query().Where(accountlisting.SubmissionIDEQ(offer.SubmissionID)).Only(ctx)
		if e == nil {
			result, e = listingView(old)
			return e
		}
		if !ent.IsNotFound(e) {
			return e
		}
		parent, e := tx.AccountSubmission.Get(ctx, offer.SubmissionID)
		if e != nil {
			return e
		}
		terms, e := decode[SellerTerms](offer.Data)
		if e != nil {
			return e
		}
		origin := accountlisting.Origin(terms.Model)
		if origin != accountlisting.OriginBuyFirst && origin != accountlisting.OriginConsignment {
			return ErrConflict
		}
		row, e := tx.AccountListing.Create().SetSubmissionID(parent.ID).SetOfferID(offer.ID).SetSellerID(offer.SellerID).SetOrigin(origin).SetGameID(parent.GameID).SetGameName(parent.GameName).SetSlug(parent.Slug).SetDraft(initialListing(offer.Data)).SetCreatedAt(s.instant()).SetUpdatedAt(s.instant()).Save(ctx)
		if e != nil {
			return e
		}
		if e = s.audit(ctx, tx, current, "inventory_created", row.ID); e != nil {
			return e
		}
		result, e = listingView(row)
		return e
	})
	return result, err
}

// reviewedMedia checks publication media. Listings on the earlier gallery keep
// their original rule; staff-built media must be ready account artwork and a
// ready listing video for every origin. Only publication (bind) records the
// video reference; blocker and progress reads stay read-only.
func (s *Store) reviewedMedia(ctx context.Context, tx *ent.Tx, row *ent.AccountListing, data Product, bind bool) error {
	if !newMedia(data) {
		return reviewedImages(ctx, tx, row, data)
	}
	if err := playoraImages(ctx, tx, append([]string{data.ThumbnailID}, data.PictureIDs...)); err != nil {
		return err
	}
	if data.VideoID == "" {
		return nil
	}
	var err error
	if bind {
		_, err = media.ReferenceStaffVideo(ctx, tx, data.VideoID, media.PurposeListing, true, s.instant())
	} else {
		err = media.CheckStaffVideo(ctx, tx.Client(), data.VideoID, media.PurposeListing)
	}
	if errors.Is(err, media.ErrInvalid) || errors.Is(err, media.ErrConflict) {
		return ErrConflict
	}
	return err
}
func reviewedImages(ctx context.Context, tx *ent.Tx, row *ent.AccountListing, data Product) error {
	if row.Origin == accountlisting.OriginPlayora {
		return playoraImages(ctx, tx, data.MediaIDs)
	}
	for _, id := range data.MediaIDs {
		image, err := tx.MediaFile.Get(ctx, id)
		if err != nil {
			return err
		}
		if image.State != mediafile.StateReady || image.Visibility != mediafile.VisibilityPublic || image.MessageID == nil {
			return ErrConflict
		}
		thread, err := tx.Conversation.Get(ctx, image.ConversationID)
		if err != nil {
			return err
		}
		if thread.SubmissionID == nil || row.SubmissionID == nil || *thread.SubmissionID != *row.SubmissionID {
			return identity.ErrForbidden
		}
	}
	return nil
}

// ChangeListing preserves each public release and refuses edits to reserved/sold inventory.
func (s *Store) ChangeListing(ctx context.Context, p *identity.Principal, id, action string, input ListingInput) (ListingView, error) {
	if input.Product.Attributes == nil {
		input.Product.Attributes = []Attribute{}
	}
	if input.Product.MediaIDs == nil {
		input.Product.MediaIDs = []string{}
	}
	if !validID(id) || !version(input.Version) {
		return ListingView{}, ErrInvalid
	}
	if action != "withdraw" {
		if issues := productIssues(input.Product); len(issues) > 0 {
			return ListingView{}, &catalog.Invalid{Issues: issues}
		}
	}
	var result ListingView
	err := s.auth.AuthorizedTransaction(ctx, p, "admin", true, func(tx *ent.Tx, current *identity.Principal) error {
		row, e := tx.AccountListing.Get(ctx, id)
		if e != nil {
			return e
		}
		if row.Version != input.Version || row.State == "reserved" || row.State == "sold" {
			return ErrConflict
		}
		active, e := tx.AccountReservation.Query().Where(accountreservation.ActiveListingIDEQ(id)).Exist(ctx)
		if e != nil {
			return e
		}
		if active {
			return ErrConflict
		}
		// PLAYORA-created inventory has no seller agreement; seller rows still
		// require their accepted offer on every change.
		var offer *ent.SellerOffer
		var offerData map[string]any
		if row.Origin != accountlisting.OriginPlayora {
			if row.OfferID == nil {
				return ErrConflict
			}
			offer, e = tx.SellerOffer.Get(ctx, *row.OfferID)
			if e != nil {
				return e
			}
			if offer.State != "accepted" {
				return ErrConflict
			}
			offerData = offer.Data
		}
		update := tx.AccountListing.UpdateOneID(id).AddVersion(1).SetUpdatedAt(s.instant())
		switch action {
		case "save", "publish":
			if err := listingCommission(input.Product, offerData); err != nil {
				return err
			}
			data, dataErr := document(input.Product)
			if dataErr != nil {
				return dataErr
			}
			update.SetDraft(data)
			if action == "save" && input.Product.VideoID != "" {
				// Publication checks readiness through reviewedMedia below.
				if _, e = media.ReferenceStaffVideo(ctx, tx, input.Product.VideoID, media.PurposeListing, false, s.instant()); e != nil {
					return e
				}
			}
			if action == "publish" {
				game, gameErr := tx.Game.Get(ctx, row.GameID)
				if gameErr != nil {
					return gameErr
				}
				available, gameErr := catalog.GameAvailable(ctx, tx.Client(), game, "accounts")
				if gameErr != nil {
					return gameErr
				}
				if !available {
					return ErrGameUnavailable
				}
				if row.Origin == accountlisting.OriginBuyFirst {
					paid, paidErr := tx.MoneyTransfer.Query().Where(moneytransfer.SellerOfferIDEQ(offer.ID), moneytransfer.KindEQ("seller_payout"), moneytransfer.StateEQ("confirmed")).Exist(ctx)
					if paidErr != nil {
						return paidErr
					}
					if !paid {
						return ErrConflict
					}
				}
				if len(input.Product.MediaIDs) > 0 && input.Product.CoverMediaID == "" {
					return &catalog.Invalid{Issues: []catalog.Issue{{Path: "product.cover_media_id", Message: "Choose a title image from the reviewed public images before publishing."}}}
				}
				if !input.PublicReviewed {
					return ErrInvalid
				}
				if e = s.reviewedMedia(ctx, tx, row, input.Product, true); e != nil {
					return e
				}
				release, releaseErr := tx.AccountListingRelease.Create().SetListingID(id).SetVersion(row.Version + 1).SetData(data).SetCreatedBy(current.User.ID).SetCreatedAt(s.instant()).Save(ctx)
				if releaseErr != nil {
					return releaseErr
				}
				amount, amountErr := strconv.ParseInt(input.Product.AmountMinor, 10, 64)
				if amountErr != nil {
					return ErrInvalid
				}
				update.SetState("published").SetCurrentRelease(release.ID).SetPublicTitle(input.Product.Title).SetPublicRegion(input.Product.Region).SetPublicRank(input.Product.Rank).SetPublicCurrency(input.Product.Currency).SetPublicAmountMinor(amount)
			}
		case "withdraw":
			update.SetState("withdrawn")
		default:
			return ErrInvalid
		}
		row, e = update.Save(ctx)
		if e != nil {
			return e
		}
		if e = availabilityevents.Changed(ctx, tx, row.GameID); e != nil {
			return e
		}
		if e = s.audit(ctx, tx, current, "listing_"+action, id); e != nil {
			return e
		}
		result, e = s.detailView(ctx, tx, row)
		return e
	})
	return result, err
}

// detailView is the one staff editing projection returned by reads and writes.
func (s *Store) detailView(ctx context.Context, tx *ent.Tx, row *ent.AccountListing) (ListingView, error) {
	result, err := listingView(row)
	if err != nil {
		return result, err
	}
	views := []ListingView{result}
	if err = payoutFacts(ctx, tx, []*ent.AccountListing{row}, views); err != nil {
		return result, err
	}
	result = views[0]
	if row.Origin == accountlisting.OriginPlayora {
		if result.Blockers, err = s.playoraBlockers(ctx, tx, row); err != nil {
			return result, err
		}
	}
	if row.State == "published" {
		if result.UnpublishedChanges, err = unpublishedChanges(ctx, tx, row, result.Draft); err != nil {
			return result, err
		}
	}
	result.Video, err = draftVideo(ctx, tx, result.Draft.VideoID)
	return result, err
}

func unpublishedChanges(ctx context.Context, tx *ent.Tx, row *ent.AccountListing, draft Product) (bool, error) {
	release, err := tx.AccountListingRelease.Get(ctx, row.CurrentRelease)
	if err != nil {
		return false, err
	}
	public, err := decode[Product](release.Data)
	if err != nil {
		return false, err
	}
	return productsDiffer(draft, public)
}

// productsDiffer compares two products as they are stored, so an empty list and
// a missing one count as the same.
func productsDiffer(a, b Product) (bool, error) {
	for _, product := range []*Product{&a, &b} {
		if len(product.Attributes) == 0 {
			product.Attributes = []Attribute{}
		}
		if len(product.MediaIDs) == 0 {
			product.MediaIDs = []string{}
		}
	}
	first, err := json.Marshal(a)
	if err != nil {
		return false, err
	}
	second, err := json.Marshal(b)
	return !bytes.Equal(first, second), err
}

// Listing reads only the staff editing projection inside live authorization.
func (s *Store) Listing(ctx context.Context, p *identity.Principal, id string) (ListingView, error) {
	var result ListingView
	if !validID(id) {
		return result, ErrInvalid
	}
	err := s.auth.AuthorizedTransaction(ctx, p, "admin", false, func(tx *ent.Tx, _ *identity.Principal) error {
		row, e := tx.AccountListing.Get(ctx, id)
		if e != nil {
			return e
		}
		result, e = s.detailView(ctx, tx, row)
		return e
	})
	return result, err
}

// InventoryFilter narrows the administrative inventory by ownership or exact origin and state.
type InventoryFilter struct {
	After, State, Ownership, Origin string
}

// InventoryCounts are per-ownership totals for the current state filter, never page counts.
type InventoryCounts struct {
	Playora int `json:"playora"`
	Seller  int `json:"seller"`
}

// Inventory provides a bounded administrative inventory cursor.
func (s *Store) Inventory(ctx context.Context, p *identity.Principal, filter InventoryFilter) ([]ListingView, string, InventoryCounts, error) {
	result := []ListingView{}
	next := ""
	counts := InventoryCounts{}
	origins, ok := inventoryOrigins(filter.Ownership, filter.Origin)
	if filter.After != "" && !validID(filter.After) || len(filter.State) > 32 || !ok {
		return result, next, counts, ErrInvalid
	}
	err := s.auth.AuthorizedTransaction(ctx, p, "admin", false, func(tx *ent.Tx, _ *identity.Principal) error {
		result, next, counts = []ListingView{}, "", InventoryCounts{}
		query := tx.AccountListing.Query().Order(ent.Asc(accountlisting.FieldID)).Limit(51)
		if filter.After != "" {
			query.Where(accountlisting.IDGT(filter.After))
		}
		if filter.State != "" {
			query.Where(accountlisting.StateEQ(filter.State))
		}
		if len(origins) > 0 {
			query.Where(accountlisting.OriginIn(origins...))
		}
		rows, e := query.All(ctx)
		if e != nil {
			return e
		}
		if len(rows) > 50 {
			next = rows[49].ID
			rows = rows[:50]
		}
		published := []string{}
		for _, row := range rows {
			v, viewErr := listingView(row)
			if viewErr != nil {
				return viewErr
			}
			result = append(result, v)
			if row.State == "published" {
				published = append(published, row.GameID)
			}
		}
		closed, e := catalog.ClosedGames(ctx, tx.Client(), published, "accounts")
		if e != nil {
			return e
		}
		for i, row := range rows {
			if row.State == "published" && closed[row.GameID] {
				result[i].Blockers = []string{"game_unavailable"}
			}
		}
		if e = payoutFacts(ctx, tx, rows, result); e != nil {
			return e
		}
		counts, e = inventoryCounts(ctx, tx, filter.State)
		return e
	})
	return result, next, counts, err
}

// PublicListing never exposes submission/seller/offer IDs or private media references.
type PublicListing struct {
	ID        string   `json:"id"`
	ReleaseID string   `json:"release_id"`
	Game      string   `json:"game"`
	Slug      string   `json:"slug"`
	State     string   `json:"state"`
	Product   Product  `json:"product"`
	Images    []string `json:"images"`
	// Thumbnail is true when Images[0] is the card-only thumbnail of
	// staff-built listing media; the pictures follow it.
	Thumbnail bool `json:"thumbnail,omitempty"`
	// Video is the published listing video. Lists carry only its URL; the
	// detail read adds its playback metadata.
	Video *media.PublicVideo `json:"video,omitempty"`
	// Price is the server customer price; product.amount_minor stays the release fact.
	Price *discounts.PriceView `json:"price,omitempty"`
	// PriceBreakdown shows the base, buyer commission and any discount.
	PriceBreakdown *PriceBreakdown `json:"price_breakdown,omitempty"`
}

func publicListing(ctx context.Context, client *ent.Client, row *ent.AccountListing) (PublicListing, error) {
	value, _, err := projectListing(ctx, client, row)
	return value, err
}

// projectListing also returns the release's private video ID for the detail read.
func projectListing(ctx context.Context, client *ent.Client, row *ent.AccountListing) (PublicListing, string, error) {
	release, err := client.AccountListingRelease.Query().Where(accountlistingrelease.IDEQ(row.CurrentRelease), accountlistingrelease.ListingIDEQ(row.ID)).Only(ctx)
	if err != nil {
		return PublicListing{}, "", err
	}
	available := false
	if row.State == "published" {
		if available, err = accountsAvailable(ctx, client, row.GameID); err != nil {
			return PublicListing{}, "", err
		}
	}
	return projectRelease(row, release, available)
}

// accountsAvailable reports whether the listing's game currently sells accounts.
func accountsAvailable(ctx context.Context, client *ent.Client, gameID string) (bool, error) {
	game, err := client.Game.Get(ctx, gameID)
	if err != nil {
		return false, err
	}
	return catalog.GameAvailable(ctx, client, game, "accounts")
}

// projectRelease is the projection without reads, so a browse page can load
// its releases and each game's availability once instead of once per card.
func projectRelease(row *ent.AccountListing, release *ent.AccountListingRelease, available bool) (PublicListing, string, error) {
	data, err := decode[Product](release.Data)
	if err != nil {
		return PublicListing{}, "", err
	}
	slot := func(i int) string {
		return "/api/v1/accounts/" + row.ID + "/images/" + strconv.Itoa(i) + "?release=" + release.ID
	}
	images := []string{}
	thumbnail := false
	var video *media.PublicVideo
	if newMedia(data) {
		// Slots follow the release order: thumbnail 0, then pictures 1..n.
		if data.ThumbnailID != "" {
			thumbnail = true
			images = append(images, slot(0))
			for i := range data.PictureIDs {
				images = append(images, slot(i+1))
			}
		}
		if data.VideoID != "" {
			video = &media.PublicVideo{URL: media.VideoPath(data.VideoID)}
		}
	} else {
		for i, id := range data.MediaIDs {
			if id == data.CoverMediaID {
				images = append([]string{slot(i)}, images...)
			} else {
				images = append(images, slot(i))
			}
		}
	}
	videoID := data.VideoID
	// Private media IDs never leave the reviewed public projection.
	data.MediaIDs = []string{}
	data.CoverMediaID, data.ThumbnailID, data.PictureIDs, data.VideoID = "", "", nil, ""
	state := row.State
	if state == "published" && !available {
		state = "unavailable"
	}
	return PublicListing{ID: row.ID, ReleaseID: release.ID, Game: row.GameName, Slug: row.Slug, State: state, Product: data, Images: images, Thumbnail: thumbnail, Video: video}, videoID, nil
}

// videoDetails adds playback metadata to the published video. A video that is
// no longer playable is omitted so the pictures stay readable; database
// failures still fail the read.
func videoDetails(ctx context.Context, client *ent.Client, id string, value PublicListing) (PublicListing, error) {
	if id == "" || value.Video == nil {
		return value, nil
	}
	info, err := media.VideoInfo(ctx, client, id)
	if errors.Is(err, media.ErrInvalid) || errors.Is(err, media.ErrConflict) || ent.IsNotFound(err) {
		value.Video = nil
		return value, nil
	}
	if err != nil {
		return value, err
	}
	value.Video = &info
	return value, nil
}

// Published provides the same explicit public projection for available, reserved and sold items.
func (s *Store) Published(ctx context.Context, id string) (PublicListing, error) {
	if !validID(id) {
		return PublicListing{}, ErrInvalid
	}
	row, err := s.client.AccountListing.Query().Where(accountlisting.IDEQ(id), accountlisting.StateIn("published", "reserved", "sold")).Only(ctx)
	if err != nil {
		return PublicListing{}, err
	}
	value, videoID, err := projectListing(ctx, s.client, row)
	if err != nil {
		return value, err
	}
	if value, err = videoDetails(ctx, s.client, videoID, value); err != nil {
		return value, err
	}
	set, err := discounts.Load(ctx, s.client, s.instant())
	if err != nil {
		return value, err
	}
	priced, _, err := pricedListing(ctx, s.client, set, row, value)
	return priced, err
}

// Browse preserves the original public ID-cursor interface for existing callers.
func (s *Store) Browse(ctx context.Context, after, slug, region, rank, search string) ([]PublicListing, string, error) {
	return s.BrowseFiltered(ctx, BrowseFilters{After: after, Slug: slug, Region: region, Rank: rank, Search: search})
}
