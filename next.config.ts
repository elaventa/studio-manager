import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Next 16 defaults. Pages that read the signed-in user stream in behind
  // <Suspense>. Never put tenant data in a "use cache" function.
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // The consent form's address is its key: keep it out of Referer headers,
  // search engines and shared caches.
  async headers() {
    return [
      {
        source: "/:area(f|p)/:token*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "private, no-store" },
        ],
      },
    ];
  },
  experimental: {
    serverActions: {
      // Photos and signatures come later; keep form posts small for now.
      bodySizeLimit: "1mb",
    },
  },
};

export default nextConfig;
