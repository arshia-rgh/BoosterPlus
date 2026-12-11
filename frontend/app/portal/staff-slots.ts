import { createContext, useContext } from "react";
import type { CustomerLink } from "../admin/customer-link";
import type { mediaReturn } from "../admin/directory-filters";
import type { Assignment, ExecutionActions } from "../fulfillment/actions";
import type ForecastControls from "../fulfillment/forecast";
import type { SupplierAttention } from "../shop/supplier-attention";
import type { LaterShopRefund } from "../shop/wallet-refund-admin";
import type ThreadControls from "../support/staff-controls";

/**
 * Staff-only parts of screens that customers share (#344). Shared modules
 * never import staff code (type imports are erased); the admin app fills
 * these at its root, so the storefront build does not contain them. Empty
 * everywhere else.
 */
export interface StaffSlots {
  Assignment?: typeof Assignment;
  CustomerLink?: typeof CustomerLink;
  ExecutionActions?: typeof ExecutionActions;
  ForecastControls?: typeof ForecastControls;
  LaterShopRefund?: typeof LaterShopRefund;
  mediaReturn?: typeof mediaReturn;
  SupplierAttention?: typeof SupplierAttention;
  ThreadControls?: typeof ThreadControls;
}
export const StaffSlotsContext = createContext<StaffSlots>({});
export const useStaffSlots = () => useContext(StaffSlotsContext);
