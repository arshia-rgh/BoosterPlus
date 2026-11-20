import { publicSitemap } from "../brand/sitemap.server";
export function loader({ request }: { request?: Request } = {}) {
  return publicSitemap("pages", request);
}
