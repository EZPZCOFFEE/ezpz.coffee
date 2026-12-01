import { NextRequest, NextResponse } from "next/server";

import { contact } from "@/lib/actions/contact";

/** JSON wrapper around the contact server action, used by the redesign forms (quote, contact, careers). */
export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid request." }, { status: 400 });
  }

  const str = (k: string, max = 5000) => (typeof body[k] === "string" ? (body[k] as string).slice(0, max) : "");

  // honeypot: real visitors never fill this hidden field
  if (str("website")) return NextResponse.json({ success: true });

  const email = str("email", 320).trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return NextResponse.json({ success: false, error: "Please enter a valid email." }, { status: 400 });
  }

  const result = await contact({
    name: str("name", 200),
    email,
    inquiry: str("inquiry", 200),
    subject: str("subject", 300),
    message: str("message"),
  });

  return NextResponse.json(result, { status: result.success ? 200 : 502 });
}
