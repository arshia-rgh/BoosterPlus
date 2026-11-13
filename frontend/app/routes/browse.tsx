import { Outlet } from "../portal-router";
import Surface from "../experience/surface";
import "../experience/experience.css";
import "../ui/type-scale.css";
export default function Browse() {
  return (
    <Surface kind="browse">
      <Outlet />
    </Surface>
  );
}
