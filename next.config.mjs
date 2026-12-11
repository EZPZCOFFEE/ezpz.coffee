import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

// Content Security Policy: the browser only loads code and data from the places listed here, so a
// script slipped onto a page can't pull more code from (or send data to) anywhere else.
// Google (Analytics + Ads) and Meta entries follow their published CSP guides; they load only
// after cookie consent. If a new tool is added to the site, add its domains here.
const GOOGLE = "https://*.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://*.googleadservices.com https://*.doubleclick.net https://*.google.com https://*.google.ca https://pagead2.googlesyndication.com";
const META = "https://connect.facebook.net https://*.facebook.com";
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' ${GOOGLE} ${META}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' data: blob: https://files.ezpz.coffee https://cdn.shopify.com",
  `connect-src 'self' https://*.myshopify.com https://*.shopify.com https://*.shopifysvc.com https://files.ezpz.coffee https://cdn.jsdelivr.net https://fonts.googleapis.com https://fonts.gstatic.com ${GOOGLE} ${META}`,
  `frame-src 'self' https://*.doubleclick.net https://*.googletagmanager.com https://*.google.com https://www.facebook.com`,
  "worker-src 'self' blob:",
  "child-src 'self' blob:",
  "manifest-src 'self'",
  "form-action 'self' https://*.myshopify.com https://*.shopify.com https://shop.app",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'self'",
  "upgrade-insecure-requests",
].join("; ");

/** @type {import('next').NextConfig} */
const nextConfig = {
  // don't advertise the framework in every response
  poweredByHeader: false,
  experimental: {
    optimizePackageImports: ["@ark-ui/react", "@phosphor-icons/react"],
  },
  images: {
    // Allow quality props used on next/image (default config only allows [75] in Next 15+).
    qualities: [75, 80, 85, 100],
    // product photos served by Shopify's CDN (shop + product pages)
    remotePatterns: [{ protocol: "https", hostname: "cdn.shopify.com" }],
    // Cap max srcset width at 1920px — 3840 is unnecessary for any real viewport.
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
  },
  // Browser caching for static files (they were all served with max-age=0, so every visit re-checked each file).
  // Short-ish lifetimes because most of these keep the same file name when they change.
  async headers() {
    const cache = (v) => [{ key: "Cache-Control", value: v }];
    // local dev: assets keep the same ?v=dev name, so never cache them or edits won't show
    if (process.env.NODE_ENV !== "production") return [{ source: "/:path*", headers: cache("no-store") }];
    // Basic hardening for every page: no framing by other sites (clickjacking), no MIME sniffing,
    // no full URLs leaked to other sites, and no camera/microphone/location access.
    const security = [
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Content-Security-Policy", value: CSP },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
      { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
    ];
    return [
      { source: "/:path*", headers: security },
      { source: "/assets/:path*", headers: cache("public, max-age=86400, stale-while-revalidate=604800") },
      { source: "/assets/fonts/:path*", headers: cache("public, max-age=2592000, stale-while-revalidate=31536000") },
      { source: "/r/:path*", headers: cache("public, max-age=3600, stale-while-revalidate=86400") },
    ];
  },
  async redirects() {
    return [
      // HTTP → HTTPS (Vercel passes x-forwarded-proto for plain-HTTP requests)
      {
        source: "/:path*",
        has: [{ type: "header", key: "x-forwarded-proto", value: "http" }],
        destination: "https://www.ezpz.coffee/:path*",
        permanent: true,
      },
      // Non-www → www
      {
        source: "/:path*",
        has: [{ type: "host", value: "ezpz.coffee" }],
        destination: "https://www.ezpz.coffee/:path*",
        permanent: true,
      },
      // Root → /en (must be before catch-all, which would send / to /en/ with trailing slash)
      { source: "/", destination: "/en", permanent: true },
      // Old French-only addresses: same content as the current pages, so send them there (avoids duplicate pages in Google)
      { source: "/:lang(en|fr)/tarifs", destination: "/:lang/pricing", permanent: true },
      { source: "/:lang(en|fr)/cafe-en-gros", destination: "/:lang/wholesale-coffee-beans", permanent: true },
      { source: "/:lang(en|fr)/carrieres", destination: "/:lang/careers", permanent: true },
      // Legacy / Shopify leftover pages
      { source: "/admin", destination: "/en", permanent: true },
      { source: "/search", destination: "/en", permanent: true },
      { source: "/wpm", destination: "/en", permanent: true },
      { source: "/cdn", destination: "/en", permanent: true },
      { source: "/b", destination: "/en", permanent: true },
      // Shopify password page leftover
      { source: "/password", destination: "/en", permanent: true },
      // Blog paths missing /en/ prefix
      { source: "/blog/:slug*", destination: "/en/blog/:slug*", permanent: true },
      // Custom coffee bag city/industry pages missing /en/ prefix
      { source: "/custom-coffee-bags-:slug(.*)", destination: "/en/custom-coffee-bags-:slug", permanent: true },
      // Catch-all: any path not already starting with a known prefix or pointing to a static file
      {
        source: "/:path((?!en|fr|api|_next|favicon|sitemap|robots|llms|manifest|opengraph|twitter|logo|logos|assets|bags|cart|color-picker|upload)[^.]*)",
        destination: "/en/:path*",
        permanent: true,
      },
    ];
  },
};

export default withNextIntl(nextConfig);
