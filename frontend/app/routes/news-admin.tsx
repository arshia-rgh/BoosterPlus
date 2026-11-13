import Identity from "../identity/identity";
import { Articles, NewArticleLink } from "../news/list";
export function meta() {
  return [{ title: "News — PLAYORA" }];
}
export default function Page() {
  return (
    <Identity title="News" capability="admin" action={<NewArticleLink />}>
      <Articles />
    </Identity>
  );
}
