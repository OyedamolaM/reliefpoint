import { randomBytes } from "node:crypto";
import { z } from "zod";
import { checkDb } from "./errors";
import { rate, type Context } from "./session";

const page = (title: string, message: string, preference?: string) =>
  new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} | ReliefPoint Pharmacy</title><body style="margin:0;background:#f3f6fa;color:#10235f;font:16px Arial,sans-serif"><main style="box-sizing:border-box;max-width:560px;margin:12vh auto;padding:32px;background:white;border:1px solid #dce4f1;border-radius:20px"><h1 style="margin-top:0">${title}</h1><p style="line-height:1.6">${message}</p><a href="/" style="display:inline-block;margin-top:12px;padding:12px 18px;background:#173fc5;color:white;border-radius:8px;text-decoration:none;font-weight:bold">Visit ReliefPoint</a></main>${preference ? `<script>try{localStorage.setItem('reliefpoint-newsletter','${preference}')}catch{}</script>` : ""}</body></html>`,
    {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    },
  );

export async function subscribeNewsletter(ctx: Context, body: unknown) {
  const { email } = z
    .object({
      email: z
        .string()
        .trim()
        .email()
        .max(180)
        .transform((value) => value.toLowerCase()),
    })
    .parse(body);
  await rate(ctx, "newsletter-subscribe", 3, 3600, email);
  const existing = checkDb(
    await ctx.db.from("newsletter_subscriptions").select("status").eq("email", email).maybeSingle(),
  );
  if (existing?.status === "subscribed")
    return { message: "If this address can be subscribed, a confirmation email is on its way." };

  const confirmation = randomBytes(32).toString("hex");
  const unsubscribe = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  checkDb(
    await ctx.db.from("newsletter_subscriptions").upsert({
      email,
      status: "pending",
      confirm_hash: ctx.hash(`newsletter-confirm:${confirmation}`),
      unsubscribe_hash: ctx.hash(`newsletter-unsubscribe:${unsubscribe}`),
      token_expires_at: expires,
      consent_at: new Date().toISOString(),
      confirmed_at: null,
      unsubscribed_at: null,
      updated_at: new Date().toISOString(),
    }),
  );
  const confirmUrl = `${ctx.origin}/api/newsletter/confirm?token=${confirmation}`;
  const unsubscribeUrl = `${ctx.origin}/api/newsletter/unsubscribe?token=${unsubscribe}`;
  checkDb(
    await ctx.db.from("notification_outbox").insert({
      dedupe: `newsletter-confirm:${randomBytes(16).toString("hex")}`,
      email,
      subject: "Confirm your ReliefPoint newsletter subscription",
      body: `Please confirm that you want to receive occasional pharmacy news and offers from ReliefPoint Pharmacy by opening this link: ${confirmUrl}\n\nIf you did not request this, you can ignore this email. You can unsubscribe at any time: ${unsubscribeUrl}`,
      kind: "newsletter",
    }),
  );
  return { message: "Check your email for a confirmation link to finish subscribing." };
}

export async function confirmNewsletter(ctx: Context, token: string, unsubscribe = false) {
  if (!/^[a-f0-9]{64}$/.test(token))
    return page("Link expired", "This newsletter link is invalid or has expired.");
  const tokenHash = ctx.hash(
    `${unsubscribe ? "newsletter-unsubscribe" : "newsletter-confirm"}:${token}`,
  );
  if (unsubscribe) {
    const row = checkDb(
      await ctx.db
        .from("newsletter_subscriptions")
        .update({
          status: "unsubscribed",
          unsubscribed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("unsubscribe_hash", tokenHash)
        .neq("status", "unsubscribed")
        .select("email")
        .maybeSingle(),
    );
    return row
      ? page(
          "Unsubscribed",
          "You will no longer receive ReliefPoint newsletter emails at this address.",
          "unsubscribed",
        )
      : page("Already updated", "This link has already been used or is no longer valid.");
  }
  const row = checkDb(
    await ctx.db
      .from("newsletter_subscriptions")
      .select("email,status,token_expires_at")
      .eq("confirm_hash", tokenHash)
      .maybeSingle(),
  );
  if (!row || row.status !== "pending" || Date.parse(row.token_expires_at) <= Date.now())
    return page(
      "Link expired",
      "This newsletter confirmation link is invalid or has expired. Please sign up again.",
    );
  checkDb(
    await ctx.db
      .from("newsletter_subscriptions")
      .update({
        status: "subscribed",
        confirmed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("email", row.email),
  );
  return new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>You’re subscribed | ReliefPoint Pharmacy</title><body style="margin:0;background:#f3f6fa;color:#10235f;font:16px Arial,sans-serif"><main style="box-sizing:border-box;max-width:560px;margin:12vh auto;padding:32px;background:white;border:1px solid #dce4f1;border-radius:20px"><h1>You’re subscribed</h1><p style="line-height:1.6">Thanks for confirming. You’ll receive occasional news and offers from ReliefPoint Pharmacy.</p><a href="/" style="display:inline-block;margin-top:12px;padding:12px 18px;background:#173fc5;color:white;border-radius:8px;text-decoration:none;font-weight:bold">Visit ReliefPoint</a></main><script>try{localStorage.setItem('reliefpoint-newsletter','subscribed')}catch{}</script></body></html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
  );
}
