import type { Metadata } from "next";

import { NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { PropsWithChildren } from "react";

import { Locale, locales } from "@/i18n/types";
import { baseUrl } from "@/lib/base-url";
import EasterEggs from "@/components/EasterEggs";
import { API_VERSION } from "@/lib/consts";

/** cache-busting for the redesign CSS/JS in /public/r */
const ASSET_V = (process.env.VERCEL_GIT_COMMIT_SHA ?? "dev").slice(0, 8);

import "../global.scss";

// Sans-serif fonts
// DM Sans is the default font - optimize it for immediate rendering
export function generateMetadata(): Metadata {
  return {
    metadataBase: new URL(baseUrl),
  };
}

export function generateStaticParams() {
  return locales.map((locale) => ({ lang: locale }));
}

interface RootLayoutProps extends PropsWithChildren {
  params: Promise<{ lang: string }>;
}

const RootLayout = async ({ children, params }: RootLayoutProps) => {
  const { lang: langParam } = await params;
  const lang = langParam as Locale;

  // Enable static rendering
  setRequestLocale(lang);

  // Get messages for client components
  const messages = await getMessages();

  return (
    <html lang={lang} suppressHydrationWarning>
      <head>
        <link rel="stylesheet" href={`/r/css/site.css?v=${ASSET_V}`} />
        <link rel="stylesheet" href={`/r/css/pages.css?v=${ASSET_V}`} />
        <link rel="icon" href="/assets/ezpz-logo-black.svg" />
        <link rel="preconnect" href="https://www.googletagmanager.com" />
        <link rel="preconnect" href="https://connect.facebook.net" crossOrigin="" />
        <link rel="dns-prefetch" href="https://www.google-analytics.com" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": ["Organization", "LocalBusiness"],
                  "@id": "https://www.ezpz.coffee/#organization",
                  name: "EZPZ Coffee",
                  alternateName: "EZPZ Coffee Canada",
                  url: "https://www.ezpz.coffee",
                  logo: {
                    "@type": "ImageObject",
                    url: "https://www.ezpz.coffee/logo.svg",
                    width: 200,
                    height: 60,
                  },
                  image: "https://www.ezpz.coffee/assets/og/ezpz-share-en.jpg",
                  description:
                    "Canada's zero-minimum custom coffee company. Custom branded coffee bags, white label, private label, and dropshipping, roasted fresh in Montreal, shipped across Canada and the USA.",
                  email: "help@ezpz.coffee",
                  foundingLocation: "Montreal, Quebec, Canada",
                  address: {
                    "@type": "PostalAddress",
                    streetAddress: "3780 Rue Saint-Patrick",
                    addressLocality: "Montréal",
                    addressRegion: "QC",
                    postalCode: "H4E 1A2",
                    addressCountry: "CA",
                  },
                  geo: {
                    "@type": "GeoCoordinates",
                    latitude: 45.4729,
                    longitude: -73.5741,
                  },
                  contactPoint: {
                    "@type": "ContactPoint",
                    contactType: "customer service",
                    email: "help@ezpz.coffee",
                    availableLanguage: ["English", "French"],
                  },
                  areaServed: [
                    { "@type": "Country", name: "Canada" },
                    { "@type": "Country", name: "United States" },
                  ],
                  knowsAbout: [
                    "custom coffee bags",
                    "private label coffee",
                    "white label coffee",
                    "coffee dropshipping",
                    "specialty coffee roasting",
                    "Nespresso capsules",
                    "freeze-dried instant coffee",
                    "ready-to-drink coffee",
                    "coffee branding",
                  ],
                  sameAs: [
                    "https://www.instagram.com/ezpz.coffee/",
                    "https://www.linkedin.com/company/ezpzcoffee/",
                  ],
                  priceRange: "$$",
                  servesCuisine: "Coffee",
                },
                {
                  "@type": "WebSite",
                  "@id": "https://www.ezpz.coffee/#website",
                  url: "https://www.ezpz.coffee",
                  name: "EZPZ Coffee",
                  description: "Canada's zero-minimum custom coffee company",
                  publisher: { "@id": "https://www.ezpz.coffee/#organization" },
                  potentialAction: {
                    "@type": "SearchAction",
                    target: {
                      "@type": "EntryPoint",
                      urlTemplate: "https://www.ezpz.coffee/en/blog?q={search_term_string}",
                    },
                    "query-input": "required name=search_term_string",
                  },
                },
              ],
            }),
          }}
        />
      </head>
      <body suppressHydrationWarning>
        <NextIntlClientProvider messages={messages}>{children}</NextIntlClientProvider>
        <EasterEggs />
        <script
          dangerouslySetInnerHTML={{
            __html: `window.EZPZ_CFG=${JSON.stringify({
              lang,
              storefrontId: process.env.NEXT_PUBLIC_STOREFRONT_ID ?? "ezpz-coffee",
              storefrontToken: process.env.NEXT_PUBLIC_STOREFRONT_API_TOKEN ?? "",
              apiVersion: API_VERSION,
              gaId: "G-2R52RRKHM3",
              adsId: "AW-18087558623",
              adsCartConversion: "AW-18087558623/sAJUCJvYy5scEN_76LBD",
              pixelId: "904606790538530",
            })};`,
          }}
        />
        <script src={`/r/js/commerce.js?v=${ASSET_V}`} defer />
        <script src={`/r/js/reveal.js?v=${ASSET_V}`} defer />
        <script src={`/r/js/site.js?v=${ASSET_V}`} defer />
      </body>
    </html>
  );
};

export default RootLayout;
