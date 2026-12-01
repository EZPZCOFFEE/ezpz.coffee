import fs from "node:fs";
import path from "node:path";

import type { Locale } from "@/i18n/types";

export interface PageScript {
  src: string;
  module: boolean;
}

export interface RedesignPage {
  route: string;
  lang: Locale;
  title: string;
  description: string;
  ogImage: string;
  /** nav section highlighted in the header (body[data-page]) */
  page: string;
  /** inner HTML of <main> */
  html: string;
  scripts: PageScript[];
  inline: string[];
  jsonld: unknown[];
}

const CONTENT_DIR = path.join(process.cwd(), "content", "pages");

const fileKey = (route: string): string => route.replace(/\//g, "__") || "index";

/** Routes served under a different slug in one language (old French URLs). */
export const ROUTE_ALIASES: Record<string, Partial<Record<Locale, string>>> = {
  carrieres: { en: "careers", fr: "careers" },
  tarifs: { en: "pricing", fr: "pricing" },
  "cafe-en-gros": { en: "wholesale-coffee-beans", fr: "wholesale-coffee-beans" },
};

export function getPage(lang: Locale, route: string): RedesignPage | null {
  const alias = ROUTE_ALIASES[route]?.[lang];
  const key = fileKey(alias ?? route);
  const file = path.join(CONTENT_DIR, lang, `${key}.json`);
  if (!fs.existsSync(file)) return null;
  const page = JSON.parse(fs.readFileSync(file, "utf8")) as RedesignPage;
  return alias ? { ...page, route } : page;
}

export function listRoutes(): string[] {
  const dir = path.join(CONTENT_DIR, "en");
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.slice(0, -5))
    .filter((k) => k !== "index")
    .map((k) => k.replace(/__/g, "/"))
    .concat(Object.keys(ROUTE_ALIASES));
}
