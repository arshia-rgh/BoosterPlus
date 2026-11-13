import Identity from "../identity/identity";
import ContentEditor from "../site/editor";
export default function Page() {
  return (
    <Identity title="Site content" capability="admin">
      <ContentEditor />
    </Identity>
  );
}
