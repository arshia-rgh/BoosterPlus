import Identity from "../identity/identity";
import OrderDetail from "../orders/detail";
import { useParams } from "../portal-router";

/** The record's h1 names it by ID ("Order 4f2a…", 04 §14.2). */
function orderTitle(id: string | undefined) {
  return id ? `Order ${id.slice(0, 8)}` : "Order";
}
export function meta({ params }: { params?: { id?: string } } = {}) {
  return [{ title: `${orderTitle(params?.id)} — PLAYORA` }];
}
export default function Page() {
  const { id } = useParams();
  return (
    <Identity record title={orderTitle(id)} capability="admin">
      <OrderDetail admin />
    </Identity>
  );
}
