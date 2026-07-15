import nodemailer from "nodemailer";
import fs from "fs";
import path from "path";
import { prisma } from "@/lib/prisma";

// ---------------------------------------------------------------------------
// Configuration – read from environment variables. In production all four are required.
// In development, missing config falls back to Ethereal (used for testing).
// ---------------------------------------------------------------------------
const SMTP_HOST = process.env.SMTP_HOST?.trim();
const SMTP_PORT = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : undefined;
const SMTP_USER = process.env.SMTP_USER?.trim();
const SMTP_PASS = process.env.SMTP_PASS?.trim();
const SMTP_SECURE = process.env.SMTP_SECURE === "true" || SMTP_PORT === 465;
const SMTP_IGNORE_TLS = process.env.SMTP_IGNORE_TLS === "true";
const SMTP_REQUIRE_TLS = process.env.SMTP_REQUIRE_TLS === "true";

const EMAIL_FROM = process.env.EMAIL_FROM?.trim() || SMTP_USER || "no-reply@example.com";

// ---------------------------------------------------------------------------
// Create a Nodemailer transporter (cached for reuse). Handles verification and fallback.
// ---------------------------------------------------------------------------
let transporter: any = null;
let transporterHealthy = false;

async function createTransporter(): Promise<any> {
  if (transporterHealthy && transporter) return transporter;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return null;

  try {
    transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT || 587,
      secure: SMTP_SECURE,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
      ignoreTLS: SMTP_IGNORE_TLS,
      requireTLS: SMTP_REQUIRE_TLS,
    });
    await transporter.verify();
    transporterHealthy = true;
    return transporter;
  } catch (err) {
    console.error("[mail] Transporter initialization failed", err);
    transporter = null;
    transporterHealthy = false;
    return null;
  }
}

// ---------------------------------------------------------------------------
// Simple template loader – reads a file from the email templates folder and replaces
// {{placeholders}} with supplied data. Very lightweight; for production you may
// swap in a full templating engine.
// ---------------------------------------------------------------------------
function renderTemplate(templateName: string, data: Record<string, string | number>): string {
  const templatePath = path.join(process.cwd(), "src", "emails", "templates", `${templateName}.html`);
  let raw = "";
  try {
    raw = fs.readFileSync(templatePath, "utf-8");
  } catch (e) {
    console.error(`[mail] Unable to read template ${templateName}`, e);
    return "";
  }
  return Object.entries(data).reduce((result, [key, value]) => {
    const placeholder = `{{${key}}}`;
    return result.split(placeholder).join(String(value));
  }, raw);
}

// ---------------------------------------------------------------------------
// Public helper – send a notification email with retry and logging.
// opts: to (string|string[]), subject, template (name of HTML file), data (for template),
// optional text fallback, cc.
// ---------------------------------------------------------------------------
export interface NotificationEmailOptions {
  to: string | string[];
  subject: string;
  template: string; // template file name without .html
  data: Record<string, string | number>;
  text?: string;
  cc?: string | string[];
}

export async function sendNotificationEmail(opts: NotificationEmailOptions): Promise<void> {
  const toList = Array.isArray(opts.to) ? opts.to.filter(Boolean) : [opts.to];
  if (toList.length === 0) return;

  const html = renderTemplate(opts.template, opts.data);
  const mail = {
    from: EMAIL_FROM,
    to: toList.join(", "),
    subject: opts.subject,
    text: opts.text || opts.subject,
    html: html || undefined,
    cc: opts.cc,
  } as any;

  const maxAttempts = 3;
  let attempt = 0;
  let sent = false;
  let errorMsg = "";

  while (attempt < maxAttempts && !sent) {
    attempt++;
    try {
      if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
        // Development – use Ethereal automatically via sendViaEthereal
        const { createTestAccount, createTransport, getTestMessageUrl } = await import("nodemailer");
        const testAccount = await createTestAccount();
        const testTransport = createTransport({
          host: "smtp.ethereal.email",
          port: 587,
          secure: false,
          auth: { user: testAccount.user, pass: testAccount.pass },
        });
        const info = await testTransport.sendMail(mail);
        console.info("[mail] Ethereal preview:", getTestMessageUrl ? getTestMessageUrl(info) : "N/A");
        sent = true;
        break;
      }

      const transp = await createTransporter();
      if (!transp) throw new Error("SMTP transporter unavailable");
      await transp.sendMail(mail);
      sent = true;
    } catch (err) {
      errorMsg = (err as Error).message;
      console.error(`[mail] Attempt ${attempt} failed`, err);
      // simple back‑off
      await new Promise((r) => setTimeout(r, 500 * attempt));
    }
  }

  // Log the attempt result to DB (non‑blocking)
  try {
    await prisma.emailLog.create({
      data: {
        to: toList.join(", "),
        subject: opts.subject,
        status: sent ? "SENT" : "FAILED",
        errorMessage: sent ? undefined : errorMsg,
        attempts: attempt,
      },
    });
  } catch (logErr) {
    console.error("[mail] Failed to write email log", logErr);
  }
}

// ---------------------------------------------------------------------------
// Backward compatible default export – simple sendEmail used elsewhere can still work.
// It forwards to sendNotificationEmail with a generic template (plain text).
// ---------------------------------------------------------------------------
export default async function sendEmail(opts: {
  to: string | string[];
  subject: string;
  text?: string;
  html?: string;
  cc?: string | string[];
}) {
  await sendNotificationEmail({
    to: opts.to,
    subject: opts.subject,
    template: "generic", // fallback to empty if not present
    data: {},
    text: opts.text,
    cc: opts.cc,
  });
}
