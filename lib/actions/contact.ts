"use server";

import { Resend } from "resend";

interface ContactPayload {
  name: string;
  email: string;
  inquiry: string;
  subject: string;
  message: string;
}

export async function contact(
  payload: ContactPayload
): Promise<{ success: boolean; error?: string }> {
  const { name, email, inquiry, subject, message } = payload;

  if (!name.trim() || !email.trim() || !subject.trim() || !message.trim()) {
    return { success: false, error: "All fields are required." };
  }

  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    console.error("[contact] RESEND_API_KEY is not set — email not sent");
    return { success: false, error: "Email service is not configured." };
  }

  const resend = new Resend(apiKey);

  // everything a visitor typed is escaped, so nobody can slip links or markup into our inbox
  const esc = (t: string) =>
    t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
  const html = `
    <table style="font-family:sans-serif;font-size:15px;color:#111;max-width:600px;width:100%">
      <tr><td style="padding:8px 0"><strong>Name:</strong> ${esc(name)}</td></tr>
      <tr><td style="padding:8px 0"><strong>Email:</strong> <a href="mailto:${encodeURIComponent(email).replace(/%40/g, "@")}">${esc(email)}</a></td></tr>
      <tr><td style="padding:8px 0"><strong>Inquiry type:</strong> ${esc(inquiry) || "—"}</td></tr>
      <tr><td style="padding:8px 0"><strong>Subject:</strong> ${esc(subject)}</td></tr>
      <tr><td style="padding:24px 0 8px"><strong>Message:</strong></td></tr>
      <tr><td style="padding:0;white-space:pre-wrap;line-height:1.6">${esc(message)}</td></tr>
    </table>
  `;

  const { error } = await resend.emails.send({
    from: "EZPZ Contact Form <contact@ezpz.coffee>",
    to: "help@ezpz.coffee",
    replyTo: email,
    subject: `[Contact] ${subject.replace(/[\r\n]+/g, " ")}`,
    html,
  });

  if (error) {
    console.error("[contact] Resend error:", error);
    return { success: false, error: "SEND_FAILED" };
  }

  return { success: true };
}
