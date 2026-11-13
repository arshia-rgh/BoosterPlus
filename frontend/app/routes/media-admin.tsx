import Identity from "../identity/identity";
import { MediaDirectory } from "../admin/directories";
export default function Page() {
  return (
    <Identity title="Media" capability="admin">
      <MediaDirectory />
    </Identity>
  );
}
