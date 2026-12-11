"use server";

import { headers } from "next/headers";

import { shopifyAdmin } from "@/lib/interfaces/shopify-admin";
import { CREATE_CUSTOMER } from "@/lib/queries/admin/create-customer";
import { GET_CUSTOMER } from "@/lib/queries/admin/get-customer";
import { UPDATE_CUSTOMER_EMAIL_SUBSCRIPTION } from "@/lib/queries/admin/update-customer-subscription";

/**
 * Extracts ISO 3166-1 alpha-2 country code from Vercel headers.
 * Returns null in local dev (no geo headers).
 */
async function getCountryFromHeaders(): Promise<string | null> {
  const headersList = await headers();
  return headersList.get("x-vercel-ip-country");
}

interface CustomerNode {
  id: string;
  displayName: string;
  defaultEmailAddress?: { emailAddress?: string | null } | null;
}

interface GetCustomerData {
  customers: {
    nodes: CustomerNode[];
  };
}

interface CustomerMutationData {
  customer?: {
    id: string;
  };
}

interface UpdateCustomerEmailSubData {
  customerEmailMarketingConsentUpdate?: CustomerMutationData;
}

interface CreateCustomerData {
  customerCreate?: CustomerMutationData;
}

export async function subscribe(
  formData: FormData
): Promise<{ success: boolean; id?: string; error?: string }> {
  const raw = formData.get("email");
  const email = typeof raw === "string" ? raw.trim() : "";

  if (!email) {
    return { success: false, error: "Email is required." };
  }
  // This action can be called directly (not only through /api/subscribe), so check here too.
  if (email.length > 254 || !/^[^@\s"*:\\`]+@[^@\s"*:\\`]+\.[^@\s"*:\\`]+$/.test(email)) {
    return { success: false, error: "Please enter a valid email." };
  }

  const country = await getCountryFromHeaders();

  try {
    // Search by the email field only (quoted), then double-check the match: a free-text or
    // wildcard search could otherwise subscribe a different customer to marketing emails.
    const getCustomerResponse = await shopifyAdmin.request(GET_CUSTOMER, {
      variables: { query: `email:"${email.replace(/["\\]/g, "")}"` },
    });

    const customerData = (getCustomerResponse as { data: GetCustomerData | undefined }).data;
    const existing = customerData?.customers.nodes.find(
      (n) => n.defaultEmailAddress?.emailAddress?.toLowerCase() === email.toLowerCase()
    );

    if (existing?.id) {
      // Customer already exists — update subscription
      const customerId: string = existing.id;
      const updateResponse = await shopifyAdmin.request(UPDATE_CUSTOMER_EMAIL_SUBSCRIPTION, {
        variables: { customerId },
      });

      const updateCustomerData = (updateResponse as { data: UpdateCustomerEmailSubData | undefined }).data;
      const id = updateCustomerData?.customerEmailMarketingConsentUpdate?.customer?.id;
      if (!id) {
        console.error("[subscribe] Update failed - no customer ID returned");
        return { success: false, error: "Failed to update subscription." };
      }
      console.log(`[subscribe] Updated: ${email} | country: ${country ?? "unknown"}`);
      return { success: true, id };
    }

    // Create new customer (only include addresses if country is available)
    const createResponse = await shopifyAdmin.request(CREATE_CUSTOMER, {
      variables: {
        email,
        addresses: country ? [{ countryCode: country }] : undefined,
      },
    });

    const createCustomerData = (createResponse as { data: CreateCustomerData | undefined }).data;
    const id = createCustomerData?.customerCreate?.customer?.id;
    if (!id) {
      console.error("[subscribe] Create failed - no customer ID returned");
      return { success: false, error: "Failed to subscribe." };
    }
    console.log(`[subscribe] Created: ${email} | country: ${country ?? "unknown"}`);
    return { success: true, id };
  } catch (error) {
    console.error("[subscribe] Exception:", error);
    return { success: false, error: "Something went wrong. Please try again." };
  }
}
