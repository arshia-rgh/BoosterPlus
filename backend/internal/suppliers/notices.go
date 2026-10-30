package suppliers

// MLBBGlobalVoucherRestriction is the owner-approved customer notice for the
// specifically identified Global voucher category, not a global game policy.
const MLBBGlobalVoucherRestriction = "Redemption is blocked by the game on accounts registered in Russia, Singapore, Philippines, Brazil, Malaysia and Indonesia."

// ProductNotices projects confirmed restrictions without exposing supplier
// identity. Imported evidence, availability and accepted snapshots are unchanged.
func ProductNotices(connection Connection, product Product) []string {
	if connection != FazerProduction || product.Kind != "gift_card" || product.Source == nil || product.Source.Family != "gift_card" || product.Source.CategoryID != "mobile_legends_voucher_global" {
		return nil
	}
	return []string{MLBBGlobalVoucherRestriction}
}

// RoutingNotices applies a notice once when an exact linked source requires it.
// Callers retain responsibility for validating draft or publication ownership.
func RoutingNotices(value *RoutingDefinition) []string {
	if value == nil || value.Identity.Delivery != "code" {
		return nil
	}
	for _, candidate := range value.Candidates {
		binding := candidate.Mapping.Binding
		if notices := ProductNotices(binding.Connection, binding.Product); len(notices) != 0 {
			return notices
		}
	}
	return nil
}
