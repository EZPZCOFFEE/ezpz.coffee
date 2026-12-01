import type { Metadata } from "next";
import { notFound } from "next/navigation";

import RedesignPage, { pageMetadata } from "@/components/redesign/RedesignPage";
import { Locale } from "@/i18n/types";
import { getPage } from "@/lib/redesign/content";

interface Props {
  params: Promise<{ lang: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  const page = getPage(lang as Locale, "");
  return page ? pageMetadata(page) : {};
}

const HomePage = async ({ params }: Props) => {
  const { lang } = await params;
  const page = getPage(lang as Locale, "");
  if (!page) notFound();
  return <RedesignPage page={page} />;
};

export default HomePage;
