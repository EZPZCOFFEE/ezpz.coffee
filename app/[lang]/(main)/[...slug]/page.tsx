import type { Metadata } from "next";
import { notFound } from "next/navigation";

import RedesignPage, { pageMetadata } from "@/components/redesign/RedesignPage";
import { Locale, locales } from "@/i18n/types";
import { getPage, listRoutes } from "@/lib/redesign/content";

export const dynamicParams = false;

export function generateStaticParams() {
  const routes = listRoutes();
  return locales.flatMap((lang) => routes.map((route) => ({ lang, slug: route.split("/") })));
}

interface Props {
  params: Promise<{ lang: string; slug: string[] }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  const page = getPage(lang as Locale, slug.join("/"));
  return page ? pageMetadata(page) : {};
}

const ContentPage = async ({ params }: Props) => {
  const { lang, slug } = await params;
  const page = getPage(lang as Locale, slug.join("/"));
  if (!page) notFound();
  return <RedesignPage page={page} />;
};

export default ContentPage;
