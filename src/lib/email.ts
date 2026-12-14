import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { headers } from "next/headers";
import { randomBytes } from "crypto";
import { rawPrisma as prisma } from "./db";
import { sha256 } from "./auth";
import { SUPPORT_EMAIL } from "./site";
import type { EmailTokenKind } from "@/generated/prisma/client";

/**
 * Email sending through SMTP (SSL on port 465), for example a cPanel mailbox:
  *   SMTP_HOST=mail.example.com  SMTP_PORT=465 (SSL)  SMTP_USER=<mailbox address>
  *   SMTP_PASSWORD=<mailbox password>  EMAIL_FROM="City Reach <mailbox address>"
 */
export function emailConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD);
}

let transport: Transporter | null = null;
function getTransport() {
  if (!emailConfigured()) throw new Error("Email sending is not set up yet (SMTP settings missing).");
  const port = Number(process.env.SMTP_PORT ?? 465);
  transport ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
  });
  return transport;
}

export async function sendEmail(msg: { to: string; subject: string; text: string; html?: string }) {
  const info = await getTransport().sendMail({
    from: process.env.EMAIL_FROM ?? `City Reach <${process.env.SMTP_USER}>`,
    to: msg.to,
    subject: msg.subject,
    text: msg.text,
    html: msg.html,
  });
  // The mail server's reply, e.g. "250 OK id=1abc-..." — the id can be looked up in cPanel's Track Delivery.
  console.log("[email]", JSON.stringify({ to: msg.to, subject: msg.subject, accepted: info.accepted, rejected: info.rejected, response: info.response, messageId: info.messageId }));
  return info;
}

/** The site's own address, for links in emails. */
export async function appUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

const TTL_MS: Record<EmailTokenKind, number> = { VERIFY: 24 * 3600_000, RESET: 3600_000 };

/** Create a single-use token; only its hash is stored. Earlier unused tokens of the same kind stop working. */
export async function createEmailToken(userId: string, kind: EmailTokenKind, ttlMs = TTL_MS[kind]) {
  const token = randomBytes(32).toString("base64url");
  await prisma.emailToken.updateMany({ where: { userId, kind, usedAt: null }, data: { usedAt: new Date() } });
  await prisma.emailToken.create({
    data: { userId, kind, tokenHash: sha256(token), expiresAt: new Date(Date.now() + ttlMs) },
  });
  return token;
}

/** Returns the token's user id if the token is valid, and marks it used. */
export async function consumeEmailToken(token: string, kind: EmailTokenKind) {
  if (!token || token.length > 200) return null;
  const row = await prisma.emailToken.findUnique({ where: { tokenHash: sha256(token) } });
  if (!row || row.kind !== kind || row.usedAt || row.expiresAt < new Date()) return null;
  const done = await prisma.emailToken.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
  return done.count === 1 ? row.userId : null;
}

/** Check a token without using it (to show the reset form). */
export async function peekEmailToken(token: string, kind: EmailTokenKind) {
  if (!token || token.length > 200) return false;
  const row = await prisma.emailToken.findUnique({ where: { tokenHash: sha256(token) } });
  return Boolean(row && row.kind === kind && !row.usedAt && row.expiresAt > new Date());
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export async function sendVerificationEmail(user: { id: string; email: string; username: string; name: string | null }) {
  const token = await createEmailToken(user.id, "VERIFY");
  const link = `${await appUrl()}/verify?token=${encodeURIComponent(token)}`;
  const hi = user.name ? `Hi ${user.name},` : "Hi,";
  await sendEmail({
    to: user.email,
    subject: "Confirm your City Reach account",
    text: `${hi}\n\nWelcome to City Reach. Confirm your email address to finish creating your account:\n\n${link}\n\nYour sign-in details:\nUsername: ${user.username}\nEmail: ${user.email}\nPassword: the one you chose when you signed up (we never send passwords by email).\n\nThis link works once and expires in 24 hours. If you didn't sign up, you can ignore this email.\n`,
    html: `<p>${escapeHtml(hi)}</p><p>Welcome to City Reach. Confirm your email address to finish creating your account:</p><p><a href="${escapeHtml(link)}">Confirm my email</a></p><p><strong>Your sign-in details</strong><br>Username: ${escapeHtml(user.username)}<br>Email: ${escapeHtml(user.email)}<br>Password: the one you chose when you signed up (we never send passwords by email).</p><p>This link works once and expires in 24 hours. If you didn't sign up, you can ignore this email.</p>`,
  });
}

export async function sendPasswordResetEmail(user: { id: string; email: string; username: string }) {
  const token = await createEmailToken(user.id, "RESET");
  const link = `${await appUrl()}/reset?token=${encodeURIComponent(token)}`;
  await sendEmail({
    to: user.email,
    subject: "Reset your City Reach password",
    text: `Someone asked to reset the password for City Reach username ${user.username}.\n\nChoose a new password here:\n\n${link}\n\nThis link works once and expires in 1 hour. If you didn't ask for this, ignore this email; your password stays the same.\n`,
    html: `<p>Someone asked to reset the password for City Reach username <strong>${escapeHtml(user.username)}</strong>.</p><p><a href="${escapeHtml(link)}">Choose a new password</a></p><p>This link works once and expires in 1 hour. If you didn't ask for this, ignore this email; your password stays the same.</p>`,
  });
}

/** Invitation from an admin: the member chooses their own password from the link (valid 7 days). */
export async function sendInviteEmail(user: { id: string; email: string; username: string; name: string | null }) {
  const token = await createEmailToken(user.id, "RESET", 7 * 24 * 3600_000);
  const link = `${await appUrl()}/reset?token=${encodeURIComponent(token)}&invite=1`;
  const hi = user.name ? `Hi ${user.name},` : "Hi,";
  await sendEmail({
    to: user.email,
    subject: "You're invited to City Reach",
    text: `${hi}\n\nYou've been invited to City Reach, a free tool for organizing local Facebook groups and pages and planning your posts.\n\nChoose your password to activate your account:\n\n${link}\n\nYour sign-in details:\nUsername: ${user.username}\nEmail: ${user.email}\nPassword: the one you choose from the link above.\n\nThis link works once and expires in 7 days.\n`,
    html: `<p>${escapeHtml(hi)}</p><p>You've been invited to City Reach, a free tool for organizing local Facebook groups and pages and planning your posts.</p><p><a href="${escapeHtml(link)}">Choose my password</a></p><p><strong>Your sign-in details</strong><br>Username: ${escapeHtml(user.username)}<br>Email: ${escapeHtml(user.email)}<br>Password: the one you choose from the link above.</p><p>This link works once and expires in 7 days.</p>`,
  });
}

/**
 * Sent once, when a new member's email is confirmed (sign-up) or an invited member sets their password.
 * Explains how to get started and how to report bugs with screenshots.
 */
export async function sendWelcomeEmail(user: { email: string; username: string; name: string | null; level: "BEGINNER" | "PRO" }) {
  const base = await appUrl();
  const hi = user.name ? `Hi ${user.name},` : "Hi,";
  const pro = user.level === "PRO";
  const levelText = pro
    ? "Your account is Pro: the full Master List and Niche Down & Dirty lists are open to you."
    : `Your account starts at Beginner. You can preview the Master List; Pro (also free) unlocks the Facebook links, rules and one-click "Add to my groups". To upgrade, click any locked item in the app or email ${SUPPORT_EMAIL}.`;
  const steps = [
    "Add your business as a brand (Brands → New).",
    pro ? "Pick ready-to-post groups from the Master List or Niche Down & Dirty and click \"Add to my groups\"." : "Preview the Master List, and use Discovery to find groups yourself.",
    "Write one post in Post Builder. Variables like {{city}} and {{niche}} fill in for each group.",
    "Run a posting session in the Posting Center.",
  ];
  const bugIntro = "City Reach is new and still improving. If something doesn't work or looks wrong, please tell us so we can fix it:";
  const bugSteps = [
    "Take a screenshot of the problem (on Windows press Windows + Shift + S; on a Mac press Command + Shift + 4; on a phone press the power and volume-down buttons).",
    "Note the page you were on and what you clicked just before it happened.",
    `Email the screenshots and a short description to ${SUPPORT_EMAIL}.`,
  ];
  await sendEmail({
    to: user.email,
    subject: "Welcome to City Reach",
    text: [
      hi, "",
      "Welcome to City Reach! Your account is ready.", "",
      `Sign in: ${base}/login`,
      `Username: ${user.username} (you can also sign in with your email address)`, "",
      levelText, "",
      "Get started in four steps:",
      ...steps.map((s, i) => `${i + 1}. ${s}`), "",
      `The Training Guide walks through every screen: ${base}/training`, "",
      "Found a bug?",
      bugIntro,
      ...bugSteps.map((s) => `- ${s}`), "",
      "Thanks for joining,",
      "City Reach",
    ].join("\n"),
    html: `<p>${escapeHtml(hi)}</p>
<p>Welcome to City Reach! Your account is ready.</p>
<p><a href="${escapeHtml(base)}/login">Sign in to City Reach</a><br>Username: <strong>${escapeHtml(user.username)}</strong> (you can also sign in with your email address)</p>
<p>${escapeHtml(levelText)}</p>
<p><strong>Get started in four steps</strong></p>
<ol>${steps.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ol>
<p>The <a href="${escapeHtml(base)}/training">Training Guide</a> walks through every screen.</p>
<p><strong>Found a bug?</strong><br>${escapeHtml(bugIntro)}</p>
<ul>${bugSteps.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ul>
<p>Thanks for joining,<br>City Reach</p>`,
  });
}
