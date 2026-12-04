import type { Metadata } from "next";
import Image from "next/image";
import { getLocale } from "next-intl/server";

import { baseUrl } from "@/lib/base-url";

export async function generateMetadata(): Promise<Metadata> {
  const fr = (await getLocale()) === "fr";
  const title = fr ? "Boutique de sacs de café personnalisés | EZPZ Coffee" : "Shop Custom Coffee Bags | EZPZ Coffee";
  const description = fr
    ? "Commandez des sacs de café à votre marque, des canettes prêtes à boire et des capsules compatibles Nespresso. Aucun minimum. Torréfié à Montréal."
    : "Browse and order custom branded coffee bags, ready-to-drink cans, and Nespresso-compatible capsules. No minimums. Roasted in Montreal, delivered across Canada.";
  const path = fr ? "/fr/shop" : "/en/shop";
  return {
    title,
    description,
    alternates: {
      canonical: path,
      languages: { "en-CA": `${baseUrl}/en/shop`, "fr-CA": `${baseUrl}/fr/shop`, "x-default": `${baseUrl}/en/shop` },
    },
    openGraph: { title, description, url: `${baseUrl}${path}`, siteName: "EZPZ Coffee", type: "website", locale: fr ? "fr_CA" : "en_CA" },
  };
}

const PRODUCTS_QUERY = `
  query ShopProducts($first: Int!, $language: LanguageCode) @inContext(language: $language) {
    products(first: $first, sortKey: TITLE) {
      nodes {
        handle
        title
        description
        productType
        availableForSale
        featuredImage {
          url
          altText
        }
        priceRange {
          minVariantPrice {
            amount
            currencyCode
          }
        }
      }
    }
  }
`;

interface ShopProduct {
  handle: string;
  title: string;
  description: string;
  productType: string;
  availableForSale: boolean;
  featuredImage: { url: string; altText: string | null } | null;
  priceRange: { minVariantPrice: { amount: string; currencyCode: string } };
}

const formatPrice = (amount: string, currencyCode: string, locale = "en-CA"): string =>
  new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currencyCode,
    minimumFractionDigits: 2,
  }).format(parseFloat(amount));

const truncate = (text: string, max = 120): string => {
  if (text.length <= max) return text;
  return text.slice(0, max).replace(/\s+\S*$/, "") + "…";
};

async function fetchProducts(language: "EN" | "FR"): Promise<ShopProduct[]> {
  const domain = process.env.NEXT_PUBLIC_STOREFRONT_ID;
  const token = process.env.NEXT_PUBLIC_STOREFRONT_API_TOKEN;
  if (!domain || !token) return [];

  const res = await fetch(`https://${domain}.myshopify.com/api/2026-01/graphql.json`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Storefront-Access-Token": token,
    },
    body: JSON.stringify({ query: PRODUCTS_QUERY, variables: { first: 50, language } }),
    cache: "no-store",
  });

  if (!res.ok) return [];
  const json = (await res.json()) as {
    data?: { products: { nodes: ShopProduct[] } };
  };
  return json.data?.products.nodes ?? [];
}

const ShopPage = async () => {
  const locale = await getLocale();
  let products: ShopProduct[] = [];
  try {
    products = await fetchProducts(locale === "fr" ? "FR" : "EN");
  } catch {
    products = [];
  }

  const fr = locale === "fr";

  return (
    <>
      <section className="p-hero on-dark">
        <div className="wrap">
          <div className="p-hero__text">
            <p className="eyebrow eyebrow--orange">{fr ? "Boutique" : "Our shop"}</p>
            <h1 className="h1">
              {fr ? "Votre marque. Votre café. Prêt à commander" : "Your brand. Your coffee. Ready to order"}
              <span className="dot">.</span>
            </h1>
            <p className="lede lede--light">
              {fr
                ? "Parcourez nos produits et lancez votre marque de café dès aujourd’hui."
                : "Browse our products and start building your coffee brand today."}
            </p>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          {products.length === 0 ? (
            <p className="lede">
              {fr ? "Produits indisponibles pour le moment. Revenez bientôt." : "Products unavailable at the moment. Check back soon."}
            </p>
          ) : (
            <div className="shop-grid">
              {products.map((product) => (
                <a key={product.handle} href={`/${locale}/product/${product.handle}`} className="shop-card">
                  <div className="shop-card__img">
                    {product.featuredImage ? (
                      <Image
                        src={product.featuredImage.url}
                        alt={product.featuredImage.altText ?? product.title}
                        fill
                        loading="lazy"
                        sizes="(max-width: 760px) 50vw, 25vw"
                      />
                    ) : (
                      <span className="shop-card__ph">EZPZ</span>
                    )}
                  </div>
                  <div className="shop-card__body">
                    {product.productType && <p className="eyebrow">{product.productType}</p>}
                    <h2>{product.title}</h2>
                    {product.description && <p>{truncate(product.description)}</p>}
                  </div>
                  <div className="shop-card__foot">
                    <span>
                      {formatPrice(product.priceRange.minVariantPrice.amount, product.priceRange.minVariantPrice.currencyCode, fr ? "fr-CA" : "en-CA")}
                    </span>
                    <span className="btn btn--orange">{fr ? "Acheter" : "Buy now"}</span>
                  </div>
                </a>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
};

export default ShopPage;
