package supply

import (
	"context"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplieritem"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func (s *Store) commitPage(ctx context.Context, row *ent.SupplierImport, input importJob, lease string, progress importProgress, products []suppliers.Product) error {
	offers := 0
	if input.Cursor > 0 {
		var err error
		offers, err = validatePage(progress.Discovery.Categories[input.Cursor-1], products)
		if err != nil {
			return s.finishFailed(ctx, row, lease, "catalog_invalid")
		}
	}
	return s.auth.StaffJobTransaction(ctx, row.CreatedBy, row.AuthVersion, func(tx *ent.Tx) error {
		if err := s.fenced(ctx, tx, row, lease); err != nil {
			return err
		}
		current, err := tx.SupplierImport.Get(ctx, row.ID)
		if err != nil {
			return err
		}
		stored, err := pageProgress(current)
		if err != nil || stored.Next != input.Cursor || stored.Retry != input.Retry || stored.Digest != input.Digest {
			return ErrConflict
		}
		if current.ProductCount+len(products) > 100000 || current.OfferCount+offers > 1000000 {
			return s.failPageTx(ctx, tx, row, "catalog_too_large")
		}
		// Several bounded INSERTs share one transaction with cursor advancement.
		// A worker crash cannot leave partially committed categories behind.
		for start := 0; start < len(products); start += 50 {
			builders := make([]*ent.SupplierItemCreate, 0, min(50, len(products)-start))
			for i := start; i < min(start+50, len(products)); i++ {
				product := products[i]
				builders = append(builders, tx.SupplierItem.Create().SetID(uuid.NewString()).SetImportID(row.ID).SetConnectionID(row.ConnectionID).SetProductID(product.ID).SetGameID(product.GameID).SetCategoryID(product.CategoryID).SetTitle(product.Name).SetData(&product).SetCreatedAt(s.now()))
			}
			if err = tx.SupplierItem.CreateBulk(builders...).Exec(ctx); err != nil {
				return err
			}
		}
		progress.Next, progress.Retry = input.Cursor+1, 0
		metadata, err := pageMetadata(progress)
		if err != nil {
			return err
		}
		complete := progress.Next == len(progress.Discovery.Categories)+1
		state := "queued"
		if complete {
			state = "complete"
			count, e := tx.SupplierItem.Query().Where(supplieritem.ImportIDEQ(row.ID)).Count(ctx)
			if e != nil {
				return e
			}
			if count != current.ProductCount+len(products) {
				return s.failPageTx(ctx, tx, row, "catalog_incomplete")
			}
			games, categories := []suppliers.Game{}, []suppliers.Category{}
			for _, category := range progress.Discovery.Categories {
				games = append(games, suppliers.Game{ID: category.Key, Name: category.Name, Icon: category.Icon})
				categories = append(categories, suppliers.Category{ID: category.Key, GameID: category.Key, Name: category.Name})
			}
			metadata["games"], metadata["categories"] = games, categories
		}
		if _, err = tx.SupplierImport.UpdateOne(current).SetState(state).SetMetadata(metadata).AddProductCount(len(products)).AddOfferCount(offers).SetLeaseOwner("").ClearLeaseUntil().SetUpdatedAt(s.now()).Save(ctx); err != nil {
			return err
		}
		if !complete {
			return s.enqueuePage(ctx, tx, row, progress, time.Second)
		}
		if _, err = tx.SupplierConnection.UpdateOneID(row.ConnectionID).SetCurrentImport(row.ID).SetActiveImport("").AddVersion(1).SetUpdatedAt(s.now()).Save(ctx); err != nil {
			return err
		}
		return audit(ctx, tx, row.CreatedBy, row.ID, "import_completed", 1, s.now())
	})
}
