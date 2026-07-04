import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Fast Refresh / HMR is already on by default in dev. These persist the
    // Turbopack cache to the .next folder so dev startup and rebuilds stay fast
    // across restarts. (Dev caching is default-on since v16.1.0; this also turns
    // it on for `next build`.)
    turbopackFileSystemCacheForDev: true,
    turbopackFileSystemCacheForBuild: true,
    serverActions: {
      allowedOrigins: ['localhost:3000', 'snq51vwm-3000.asse.devtunnels.ms'],
    },
  },
};

export default nextConfig;
