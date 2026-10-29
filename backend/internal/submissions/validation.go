package submissions

import (
	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/media"
)

func editIssues(input Edit) []catalog.Issue {
	var issues []catalog.Issue
	if !text(input.Title, 1, 120) {
		issues = append(issues, catalog.Issue{Path: "title", Message: "Enter an account title of 1–120 characters."})
	}
	if !text(input.OwnershipNotes, 0, 2000) {
		issues = append(issues, catalog.Issue{Path: "ownership_notes", Message: "Use no more than 2,000 characters, without control characters."})
	}
	return issues
}

// validMediaInput accepts one fixed seller slot and either a canonical media ID
// or an empty ID, which clears the slot.
func validMediaInput(input MediaInput) bool {
	switch input.Slot {
	case media.SlotProfile, media.SlotSeasons, media.SlotOther, media.SlotVideo:
	default:
		return false
	}
	if input.MediaID == "" {
		return true
	}
	id, err := uuid.Parse(input.MediaID)
	return err == nil && id.String() == input.MediaID
}
