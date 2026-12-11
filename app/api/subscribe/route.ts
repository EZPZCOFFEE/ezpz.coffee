import { NextRequest, NextResponse } from "next/server";

import { subscribe } from "@/lib/actions/subscribe";

/** JSON wrapper around the newsletter server action (creates/updates the Shopify customer). */
export async function POST(request: NextRequest) {
  let email = "";
  try {
    const body = await request.json();
    email = typeof body.email === "string" ? body.email.trim().slice(0, 320) : "";
    if (typeof body.website === "string" && body.website) return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ success: false, error: "Invalid request." }, { status: 400 });
  }
  if (!/^[^@\s"*:\\]+@[^@\s"*:\\]+\.[^@\s"*:\\]+$/.test(email)) {
    return NextResponse.json({ success: false, error: "Please enter a valid email." }, { status: 400 });
  }
  const form = new FormData();
  form.set("email", email);
  const result = await subscribe(form);
  return NextResponse.json(result, { status: result.success ? 200 : 502 });
}
