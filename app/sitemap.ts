import { flattenConnection } from "@shopify/hydrogen-react";
import { MetadataRoute } from "next";

import { shopifyQuery } from "@/lib/interfaces/shopify";
import { ShopifyCollectionOperation, GET_COLLECTION } from "@/lib/queries/get-collection";
import { listRoutes, ROUTE_ALIASES } from "@/lib/redesign/content";
import { baseUrl } from "@utils/base-url";

/**
 * Every content page in English and French, with hreflang alternates, plus the Shopify
 * product pages, plus the old French-only slugs (carrieres, tarifs, cafe-en-gros).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date().toISOString();
  const routes = ["", ...listRoutes().filter((r) => !(r in ROUTE_ALIASES))];

  const pages: MetadataRoute.Sitemap = routes.flatMap((route) => {
    const en = `${baseUrl}/en${route ? `/${route}` : ""}`;
    const fr = `${baseUrl}/fr${route ? `/${route}` : ""}`;
    const alternates = { languages: { "en-CA": en, "fr-CA": fr } };
    return [
      { url: en, lastModified: now, alternates },
      { url: fr, lastModified: now, alternates },
    ];
  });

  let productRoutes: MetadataRoute.Sitemap = [];
  try {
    const data = await shopifyQuery<ShopifyCollectionOperation["data"], ShopifyCollectionOperation["variables"]>(
      GET_COLLECTION,
      { collectionHandle: "shop-all" }
    );
    const products = data.collection?.products && flattenConnection(data.collection.products);
    productRoutes =
      products?.map((product) => ({
        url: `${baseUrl}/en/product/${product.handle}`,
        lastModified: (product.updatedAt as string) ?? now,
      })) ?? [];
  } catch (error) {
    if (process.env.NODE_ENV !== "production") console.error("Failed to build Shopify sitemap entries", error);
  }

  // old French-only slugs stay listed (French version only), as on the live sitemap
  const aliasRoutes: MetadataRoute.Sitemap = Object.keys(ROUTE_ALIASES).map((r) => ({ url: `${baseUrl}/fr/${r}`, lastModified: now }));

  return [...pages, ...aliasRoutes, ...productRoutes, { url: `${baseUrl}/en/shop`, lastModified: now }];
}
