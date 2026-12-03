import type { NextConfig } from "next";

// Baseline security headers. No inline-script CSP yet (Next.js needs nonces for
// that); these restrict framing, MIME sniffing, referrers and device APIs.
const securityHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The methodology page became Sources and transparency. Fragments (#sources,
  // #status, #summaries …) are kept by the browser across the redirect.
  async redirects() {
    return [{ source: "/methodology", destination: "/transparency", permanent: true }];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
