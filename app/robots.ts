export default function robots() {
  return {
    rules: { user: "*", allow: "/", disallow: ["/admin", "/api"] },
    sitemap: (process.env.SITE_URL || "http://localhost:3000") + "/sitemap.xml",
  };
}
