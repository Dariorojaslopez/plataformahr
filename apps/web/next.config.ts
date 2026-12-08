import path from "node:path";
import type { NextConfig } from "next";

/**
 * Security headers for the Next.js app.
 * The document CSP is set per request in src/proxy.ts so scripts use a nonce
 * instead of 'unsafe-inline'.
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(self), geolocation=()",
  },
];

const nextConfig: NextConfig = {
  output: "standalone",
  transpilePackages: ["@talento/shared"],
  // Monorepo: include files outside apps/web for standalone tracing.
  outputFileTracingRoot: path.join(__dirname, "../.."),
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  // Hide the Next.js "N" floating DevTools badge in development.
  devIndicators: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
