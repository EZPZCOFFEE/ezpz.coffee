import { PropsWithChildren } from "react";
import { headers } from "next/headers";

import { CartProvider } from "@/components/custom/Cart/CartContext";
import { WhiteeeShopifyProvider } from "@/components/custom/ShopifyProvider";

const BASE_URL = "https://www.ezpz.coffee";

const toLabel = (segment: string): string =>
  segment
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

/**
 * Site shell for the redesign. The header, mega menu, drawers and footer are built
 * client-side by /r/js/site.js into the two [data-chrome] placeholders; the Shopify
 * providers stay so the store pages (shop, product) keep working with the same cart.
 */
const MainLayout = async ({ children }: PropsWithChildren) => {
  const pathname = (await headers()).get("x-pathname") ?? "";
  const localeMatch = pathname.match(/^(\/[a-z]{2})/);
  const localePrefix = localeMatch?.[1] ?? "/en";
  const pathWithoutLocale = pathname.slice(localePrefix.length) || "/";
  const segments = pathWithoutLocale.split("/").filter(Boolean);

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${BASE_URL}${localePrefix}` },
      ...segments.map((segment, i) => ({
        "@type": "ListItem",
        position: i + 2,
        name: toLabel(segment),
        item: `${BASE_URL}${localePrefix}/${segments.slice(0, i + 1).join("/")}`,
      })),
    ],
  };

  return (
    <WhiteeeShopifyProvider countryCode="CA" languageCode={localePrefix === "/fr" ? "FR" : "EN"}>
      <CartProvider>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
        <div className="rd-chrome" style={{ display: "contents" }} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: '<div data-chrome="top"></div>' }} />
        <main>{children}</main>
        <div suppressHydrationWarning dangerouslySetInnerHTML={{ __html: '<div data-chrome="footer"></div>' }} />
      </CartProvider>
    </WhiteeeShopifyProvider>
  );
};

export default MainLayout;
