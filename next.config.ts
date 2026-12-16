import type { NextConfig } from "next";

/**
 * Next.js configuration tailored for F1 Stats Hub and Vercel deployment.
 * Allows official Formula 1 driver headshots and circuit track assets
 * served from media.formula1.com.
 */
const nextConfig: NextConfig = {
  output: "standalone",
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "media.formula1.com",
      },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
