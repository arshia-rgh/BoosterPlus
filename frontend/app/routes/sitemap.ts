import { publicSitemap } from "../brand/sitemap.server";
export function loader() {
  return publicSitemap("index");
}
