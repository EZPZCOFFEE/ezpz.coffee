"use server";

import { timingSafeEqual } from "node:crypto";

import { cookies } from "next/headers";

import { getSitePassword, unlockToken } from "@/lib/data/get-site-settings";

const UNLOCK_COOKIE_NAME = "site-unlocked";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

interface UnlockResult {
  success: boolean;
  error?: string;
}

const same = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export async function unlockSite(formData: FormData): Promise<UnlockResult> {
  const password = formData.get("password");

  if (typeof password !== "string" || !password.trim()) {
    return { success: false, error: "Password is required" };
  }

  const sitePassword = getSitePassword();
  if (!sitePassword) {
    console.error("[unlockSite] SITE_PASSWORD is not set");
    return { success: false, error: "Site password not configured" };
  }

  if (!same(password, sitePassword)) {
    // slow down guessing
    await new Promise((r) => setTimeout(r, 800));
    return { success: false, error: "Incorrect password" };
  }

  const cookieStore = await cookies();
  cookieStore.set(UNLOCK_COOKIE_NAME, await unlockToken(sitePassword), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: COOKIE_MAX_AGE,
    path: "/",
  });

  return { success: true };
}
