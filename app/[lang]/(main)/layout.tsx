import fs from "fs";
import path from "path";
import { PropsWithChildren } from "react";
import { headers } from "next/headers";

import { CartProvider } from "@/components/custom/Cart/CartContext";
import { WhiteeeShopifyProvider } from "@/components/custom/ShopifyProvider";
import { jsonLd } from "@/lib/json-ld";

const BASE_URL = "https://www.ezpz.coffee";

/** Header/menu/footer HTML as site.js renders it (see scripts/snapshot-chrome.py). */
type Chrome = Record<"en" | "fr", { top: string; footer: string }>;
const CHROME: Chrome | null = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(process.cwd(), "content", "chrome.json"), "utf8"));
  } catch {
    return null;
  }
})();
const escAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");

const toLabel = (segment: string): string =>
  segment
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

/**
 * Site shell for the redesign. The header, mega menu, drawers and footer are server-rendered
 * from content/chrome.json (so crawlers see the links and nothing shifts), then site.js swaps in
 * the same markup with the current menu item highlighted and its behaviour attached. The Shopify
 * providers stay so the store pages (shop, product) keep working with the same cart.
 */
const MainLayout = async ({ children }: PropsWithChildren) => {
  const pathname = (await headers()).get("x-pathname") ?? "";
  const localeMatch = pathname.match(/^(\/[a-z]{2})/);
  const localePrefix = localeMatch?.[1] ?? "/en";
  const pathWithoutLocale = pathname.slice(localePrefix.length) || "/";
  const segments = pathWithoutLocale.split("/").filter(Boolean);

  const lang = localePrefix === "/fr" ? "fr" : "en";
  const rest = pathWithoutLocale === "/" ? "" : escAttr(pathWithoutLocale);
  const chrome = CHROME?.[lang];
  const top = chrome
    ? chrome.top
        .replace(/href="\/en"( aria-current="true")? lang="en"/g, `href="/en${rest}"$1 lang="en"`)
        .replace(/href="\/fr"( aria-current="true")? lang="fr"/g, `href="/fr${rest}"$1 lang="fr"`)
    : "";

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
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbSchema) }} />
        <div className="rd-chrome" style={{ display: "contents" }} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: `<div data-chrome="top">${top}</div>` }} />
        <main>{children}</main>
        <div suppressHydrationWarning dangerouslySetInnerHTML={{ __html: `<div data-chrome="footer">${chrome?.footer ?? ""}</div>` }} />
      </CartProvider>
    </WhiteeeShopifyProvider>
  );
};

export default MainLayout;
