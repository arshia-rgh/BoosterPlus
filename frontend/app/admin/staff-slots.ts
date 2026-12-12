import type { StaffSlots } from "../portal/staff-slots";
import { Assignment, ExecutionActions } from "../fulfillment/actions";
import ForecastControls from "../fulfillment/forecast";
import { SupplierAttention } from "../shop/supplier-attention";
import { LaterShopRefund } from "../shop/wallet-refund-admin";
import ThreadControls from "../support/staff-controls";
import { CustomerLink } from "./customer-link";
import { mediaReturn } from "./directory-filters";

/** The admin app's staff parts of shared screens (#344). */
export const staffSlots: StaffSlots = {
  Assignment,
  CustomerLink,
  ExecutionActions,
  ForecastControls,
  LaterShopRefund,
  mediaReturn,
  SupplierAttention,
  ThreadControls,
};
