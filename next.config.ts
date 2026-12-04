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
  experimental: {
    serverActions: {
      // Photos and signatures come later; keep form posts small for now.
      bodySizeLimit: "1mb",
    },
  },
};

export default nextConfig;
