import type { Metadata } from "next";

import type { Locale } from "@/i18n/types";
import { baseUrl } from "@/lib/base-url";
import type { RedesignPage as Page } from "@/lib/redesign/content";
import { jsonLd } from "@/lib/json-ld";

const canonicalPath = (lang: Locale, route: string) => `/${lang}${route ? `/${route}` : ""}`;

export function pageMetadata(page: Page): Metadata {
  const url = `${baseUrl}${canonicalPath(page.lang, page.route)}`;
  const en = `${baseUrl}${canonicalPath("en", page.route)}`;
  const fr = `${baseUrl}${canonicalPath("fr", page.route)}`;
  return {
    title: { absolute: page.title },
    description: page.description,
    alternates: {
      canonical: url,
      languages: { "en-CA": en, "fr-CA": fr, "x-default": en },
    },
    openGraph: {
      title: page.title,
      description: page.description,
      url,
      type: "website",
      locale: page.lang === "fr" ? "fr_CA" : "en_CA",
      images: [{ url: page.ogImage, width: 1200, height: 630, alt: page.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: page.title,
      description: page.description,
      images: [page.ogImage],
    },
  };
}

/** Server-rendered page body from the redesign content files. */
const RedesignPage = ({ page }: { page: Page }) => (
  <>
    {page.jsonld.map((block, i) => (
      <script
        key={`ld-${i}`}
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(block) }}
      />
    ))}
    <script dangerouslySetInnerHTML={{ __html: `document.body.dataset.page=${JSON.stringify(page.page)};` }} />
    <div className="rd-main" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: page.html }} />
    {page.inline.map((code, i) => (
      <script key={`in-${i}`} dangerouslySetInnerHTML={{ __html: code }} />
    ))}
    {page.scripts.map((s) =>
      s.module ? (
        <script key={s.src} type="module" src={s.src} />
      ) : (
        <script key={s.src} src={s.src} defer />
      )
    )}
  </>
);

export default RedesignPage;
