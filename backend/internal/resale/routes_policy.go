package resale

// validateSellerRoute requires the seller's proceeds to be denominated and
// settled in USD. Earlier crypto terms remain readable on accepted offers.
func validateSellerRoute(terms SellerTerms) error {
	if terms.Currency != "usd" || terms.Network != "wallet" || terms.Commission == nil || terms.Commission.Rate != "1" {
		return commissionIssue("terms.currency", "New seller proceeds are credited to the seller’s USD wallet.")
	}
	return nil
}
