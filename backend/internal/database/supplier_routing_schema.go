package database

import (
	"context"
	"database/sql"
	"errors"
	"strings"
)

// checkSupplierRoutingShape catches schema drift before a new connection can
// truncate its pinned identity or a NULL selection fence can reject new orders.
func checkSupplierRoutingShape(ctx context.Context, db *sql.DB) error {
	var count int
	if err := db.QueryRowContext(ctx, "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND ((table_name='supplier_purchases' AND column_name IN ('provider_id','candidate_provider_id')) OR (table_name='supplier_attempts' AND column_name='provider_id') OR (table_name='supplier_native_attempts' AND column_name IN ('provider_id','public_id'))) AND character_maximum_length>=80").Scan(&count); err != nil {
		return err
	}
	if count != 5 {
		return errors.New("incompatible native supplier order identity capacity")
	}
	if err := db.QueryRowContext(ctx, "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='supplier_native_attempts' AND column_name IN ('provider_id','public_id','scan') AND is_nullable='YES'").Scan(&count); err != nil {
		return err
	}
	if count != 3 {
		return errors.New("incompatible native supplier request nullability")
	}
	var purpose string
	if err := db.QueryRowContext(ctx, "SELECT column_type FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='secret_bundles' AND column_name='purpose'").Scan(&purpose); err != nil {
		return err
	}
	if !strings.Contains(purpose, "'supplier_request'") {
		return errors.New("native supplier request vault scope missing")
	}
	if err := db.QueryRowContext(ctx, "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name IN ('supplier_connections','supplier_imports','supplier_purchases','supplier_offer_links') AND column_name='merchant_id' AND character_maximum_length>=64").Scan(&count); err != nil {
		return err
	}
	if count != 4 {
		return errors.New("incompatible supplier merchant identity capacity")
	}
	if err := db.QueryRowContext(ctx, "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND ((table_name='supplier_routing_plans' AND column_name IN ('selected_purchase_id','selection','selected_at','lease_until')) OR (table_name='supplier_routing_quotes' AND column_name IN ('order_id','discount')) OR (table_name='supplier_routing_bindings' AND column_name='release_id')) AND is_nullable='YES'").Scan(&count); err != nil {
		return err
	}
	if count != 7 {
		return errors.New("incompatible supplier routing pointer nullability")
	}
	if err := db.QueryRowContext(ctx, "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='supplier_offer_links' AND column_name IN ('connection_id','merchant_id','product_id','offer_id') AND collation_name='utf8mb4_bin'").Scan(&count); err != nil {
		return err
	}
	if count != 4 {
		return errors.New("incompatible supplier source identity comparison")
	}
	return nil
}
