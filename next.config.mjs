const preview = process.env.LOCAL_DB === "true" && !process.env.DATABASE_URL;
export default {
  devIndicators: false,
  poweredByHeader: false,
  env: { SANTA_BUILD_LOCAL: preview ? "yes" : "no" },
  serverExternalPackages: preview
    ? ["@electric-sql/pglite", "postgres"]
    : ["postgres"],
  images: { unoptimized: true },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};
