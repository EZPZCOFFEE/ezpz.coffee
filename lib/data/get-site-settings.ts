import type { TypedDocumentNode } from "@graphql-typed-document-node/core";
import { parse } from "graphql";

import { shopifyQuery } from "@/lib/interfaces/shopify";

/*
 * Optional "site locked" password wall.
 *
 * - On/off switch: the Shopify shop metafield site_settings.password_enabled ("true" / "false").
 *   It is not secret, so it is read with the storefront API.
 * - The password itself: the SITE_PASSWORD environment variable (set in Vercel), never Shopify.
 *   The old site_settings.password metafield was readable by anyone through the public
 *   storefront key every page uses, so it is no longer read and should be deleted in Shopify.
 */

type WallQuery = { shop: { enabled?: { value: string } | null } };
const WALL_QUERY = parse(`
  query GetPasswordWall {
    shop {
      enabled: metafield(namespace: "site_settings", key: "password_enabled") {
        value
      }
    }
  }
`) as unknown as TypedDocumentNode<WallQuery, Record<string, never>>;

// In-memory cache (works in the proxy and in server code) so Shopify isn't asked on every request.
const CACHE_TTL = 60 * 1000;
let cached: { enabled: boolean; expires: number } | null = null;

/** Whether the password wall is on. Falls back to off if Shopify can't be reached. */
export async function getPasswordWallEnabled(): Promise<boolean> {
  const now = Date.now();
  if (cached && cached.expires > now) return cached.enabled;
  let enabled = false;
  try {
    const data = await shopifyQuery<WallQuery>(WALL_QUERY);
    enabled = data?.shop?.enabled?.value?.toLowerCase() === "true";
  } catch (error) {
    console.error("[password wall] Couldn't read the on/off setting from Shopify:", error);
  }
  cached = { enabled, expires: now + CACHE_TTL };
  return enabled;
}

/** The wall's password, from the server-only SITE_PASSWORD environment variable. */
export function getSitePassword(): string | undefined {
  return process.env.SITE_PASSWORD || undefined;
}

/** Cookie value proving the visitor typed the password. It changes when the password changes,
 *  and can't be guessed without knowing it (unlike the old cookie value "true"). */
export async function unlockToken(password: string): Promise<string> {
  const bytes = new TextEncoder().encode(`ezpz-site-unlock:${password}`);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}
