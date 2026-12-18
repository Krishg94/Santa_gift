import { nav, policies } from "../lib/shared";
export default function sitemap() {
  return Object.keys({ ...nav, ...policies, how: "" }).map((k) => ({
    url: (process.env.SITE_URL || "http://localhost:3000") + "/" + k,
  }));
}
