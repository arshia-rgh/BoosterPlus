package supply

import (
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func TestPagedImportRejectsTerminalCursorWhileUnfinished(t *testing.T) {
	for _, categories := range [][]suppliers.DiscoveryCategory{{}, {{Key: "category", Family: "topup", NativeID: "native", Name: "Name"}}} {
		discovery := suppliers.CatalogDiscovery{Version: 1, Connection: suppliers.FazerProduction, Categories: categories}
		digest, err := suppliers.DiscoveryDigest(discovery)
		if err != nil {
			t.Fatal(err)
		}
		metadata, err := pageMetadata(importProgress{Discovery: discovery, Digest: digest, Next: len(categories) + 1})
		if err != nil {
			t.Fatal(err)
		}
		for _, state := range []string{"queued", "loading"} {
			if _, err = pageProgress(&ent.SupplierImport{ConnectionID: string(suppliers.FazerProduction), State: state, Metadata: metadata}); err == nil {
				t.Fatal("terminal cursor could index beyond discovery")
			}
		}
	}
}
