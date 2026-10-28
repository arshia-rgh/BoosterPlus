package suppliers

import "regexp"

// FazerProduction is a separate fixed-host adapter, never a GameCore endpoint.
const FazerProduction Connection = "fazercards-production"

var numericMerchant = regexp.MustCompile(`^[0-9]{1,20}$`)
var pinnedMerchant = regexp.MustCompile(`^[a-f0-9]{64}$`)

// ValidMerchantIdentity preserves each provider's identity namespace. FazerCards
// uses a privately pinned account fingerprint; a token is never an identity.
func ValidMerchantIdentity(connection Connection, merchant string) bool {
	switch connection {
	case NexusSandbox, NexusProduction, VendoriaTest, VendoriaProduction:
		return numericMerchant.MatchString(merchant)
	case FazerProduction:
		return pinnedMerchant.MatchString(merchant)
	default:
		return false
	}
}
