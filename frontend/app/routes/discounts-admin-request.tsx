import Identity from "../identity/identity";
import { SellerRequestReview } from "../discounts/seller-requests";
export function meta() {
  return [{ title: "Seller discount request — PLAYORA" }];
}
export default function Page() {
  return (
    <Identity record title="Seller discount request" capability="admin">
      <SellerRequestReview />
    </Identity>
  );
}
