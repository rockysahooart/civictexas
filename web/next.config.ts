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
    return [
      { source: "/methodology", destination: "/transparency", permanent: true },
      // My life and My profession became the reader's own edition on the front page. Temporary, so the names stay
      // free if they come back.
      { source: "/my-life", destination: "/#your-edition", permanent: false },
      { source: "/my-profession", destination: "/#your-edition", permanent: false },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // The former Vercel address redirects to texascivic.org today. If it is ever switched to serve the site
      // directly (a fallback for networks that block the new domain), search engines must not index it twice.
      {
        source: "/:path*",
        has: [{ type: "host", value: "civictexas-seven.vercel.app" }],
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      },
    ];
  },
};

export default nextConfig;
