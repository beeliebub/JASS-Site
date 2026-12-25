import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // For this address only: a live map on a subdomain may still have to answer without HTTPS.
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
  { key: "X-Frame-Options", value: "DENY" },
];

// Answers of the API are data and pictures. Opened directly, they may load and
// run nothing. The policy of the pages is made per request in proxy.ts.
const apiHeaders = [{ key: "Content-Security-Policy", value: "default-src 'none'; frame-ancestors 'none'" }];

const nextConfig: NextConfig = {
  // Which framework the site runs on is nobody's business.
  poweredByHeader: false,
  // Caddy compresses (see Caddyfile). It knows zstd, which packs the drawings, sent once as HTML and once as data, far smaller.
  compress: false,
  // Only the site's own uploads may be scaled, so nobody can make the server work on other files.
  images: {
    localPatterns: [{ pathname: "/api/uploads/images/**", search: "" }],
    // Without a limit the scaled copies may take half of the free disk, which the backups need too.
    maximumDiskCacheSize: 500_000_000,
  },
  async headers() {
    return [
      { source: "/(.*)", headers: securityHeaders },
      { source: "/api/(.*)", headers: apiHeaders },
      // Every page names these, and without a time browsers ask for them again and again.
      { source: "/:file(favicon\\.ico|apple-icon\\.png|share-picture\\.png)", headers: [{ key: "Cache-Control", value: "public, max-age=3600" }] },
    ];
  },
};

export default nextConfig;
