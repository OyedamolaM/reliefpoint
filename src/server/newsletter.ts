import { randomBytes } from "node:crypto";
import { z } from "zod";
import { AppError, checkDb } from "./errors";
import { rate, requireStaff, type Context } from "./session";

const page = (title: string, message: string, preference?: string) =>
  new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} | ReliefPoint Pharmacy</title><body style="margin:0;background:#f3f6fa;color:#10235f;font:16px Arial,sans-serif"><main style="box-sizing:border-box;max-width:560px;margin:12vh auto;padding:32px;background:white;border:1px solid #dce4f1;border-radius:20px"><h1 style="margin-top:0">${title}</h1><p style="line-height:1.6">${message}</p><a href="/" style="display:inline-block;margin-top:12px;padding:12px 18px;background:#173fc5;color:white;border-radius:8px;text-decoration:none;font-weight:bold">Visit ReliefPoint</a></main>${preference ? `<script>try{localStorage.setItem('reliefpoint-newsletter','${preference}')}catch{}</script>` : ""}</body></html>`,
    {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    },
  );

export async function subscribeNewsletter(ctx: Context, body: unknown) {
  const { name, email } = z
    .object({
      name: z.string().trim().min(2).max(100),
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
  if (existing?.status === "subscribed") {
    checkDb(
      await ctx.db
        .from("newsletter_subscriptions")
        .update({ name, updated_at: new Date().toISOString() })
        .eq("email", email)
        .eq("status", "subscribed"),
    );
    return { message: "If this address can be subscribed, a confirmation email is on its way." };
  }

  const confirmation = randomBytes(32).toString("hex");
  const unsubscribe = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  checkDb(
    await ctx.db.from("newsletter_subscriptions").upsert({
      name,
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
    const campaignLink = checkDb(
      await ctx.db
        .from("newsletter_unsubscribe_tokens")
        .select("email")
        .eq("token_hash", tokenHash)
        .maybeSingle(),
    );
    if (campaignLink) {
      const unsubscribed = checkDb(
        await ctx.db
          .from("newsletter_subscriptions")
          .update({
            status: "unsubscribed",
            unsubscribed_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("email", campaignLink.email)
          .neq("status", "unsubscribed")
          .select("email")
          .maybeSingle(),
      );
      return unsubscribed
        ? page(
            "Unsubscribed",
            "You will no longer receive ReliefPoint newsletter emails.",
            "unsubscribed",
          )
        : page("Already updated", "This address has already been unsubscribed.", "unsubscribed");
    }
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

export async function newsletterAdminData(ctx: Context, params = new URLSearchParams()) {
  await requireStaff(ctx, ["owner", "admin"]);
  const page = Math.max(0, Math.min(10000, Number(params.get("page")) || 0));
  const pageSize = 100;
  const [subscribed, pending, unsubscribed, campaigns] = await Promise.all([
    ctx.db
      .from("newsletter_subscriptions")
      .select("email", { count: "exact", head: true })
      .eq("status", "subscribed"),
    ctx.db
      .from("newsletter_subscriptions")
      .select("email", { count: "exact", head: true })
      .eq("status", "pending"),
    ctx.db
      .from("newsletter_subscriptions")
      .select("email", { count: "exact", head: true })
      .eq("status", "unsubscribed"),
    ctx.db
      .from("newsletter_campaigns")
      .select("id,subject,recipient_count,created_at")
      .order("created_at", { ascending: false })
      .limit(10),
  ]);
  if (subscribed.error) checkDb(subscribed);
  if (pending.error) checkDb(pending);
  if (unsubscribed.error) checkDb(unsubscribed);
  // Fetch the requested page separately so counts remain exact and stable.
  const subscriberPage = checkDb(
    await ctx.db
      .from("newsletter_subscriptions")
      .select("name,email,confirmed_at")
      .eq("status", "subscribed")
      .order("confirmed_at", { ascending: false })
      .range(page * pageSize, page * pageSize + pageSize - 1),
  ) ?? [];
  return {
    counts: {
      subscribed: subscribed.count ?? 0,
      pending: pending.count ?? 0,
      unsubscribed: unsubscribed.count ?? 0,
    },
    subscribers: subscriberPage,
    subscriberPage: page,
    campaigns: checkDb(campaigns) ?? [],
  };
}

export async function queueNewsletterCampaign(ctx: Context, body: unknown) {
  const actor = await requireStaff(ctx, ["owner", "admin"]);
  const input = z
    .object({
      id: z.string().uuid(),
      subject: z
        .string()
        .trim()
        .min(5)
        .max(160)
        .refine((value) => !/[\r\n]/.test(value)),
      body: z.string().trim().min(10).max(5000),
      ctaLabel: z.string().trim().min(1).max(40).optional(),
      ctaUrl: z.string().trim().min(1).max(1000).optional(),
    })
    .superRefine((value, refinement) => {
      const hasLabel = Boolean(value.ctaLabel);
      const hasUrl = Boolean(value.ctaUrl);
      if (hasLabel !== hasUrl) {
        refinement.addIssue({ code: "custom", message: "CTA label and URL must be provided together." });
        return;
      }
      if (!hasUrl) return;
      const localPath = value.ctaUrl!.startsWith("/") && !value.ctaUrl!.startsWith("//");
      let secureUrl = false;
      try {
        const parsed = new URL(value.ctaUrl!);
        secureUrl = parsed.protocol === "https:" && !parsed.username && !parsed.password;
      } catch {
        /* Site-relative links are supported too. */
      }
      if (!localPath && !secureUrl)
        refinement.addIssue({ code: "custom", message: "CTA link must be a site path or HTTPS URL." });
    })
    .parse(body);
  await rate(ctx, "newsletter-campaign", 2, 3600, actor.id);

  const recipients: { email: string; token_hash: string; unsubscribe_url: string }[] = [];
  for (let offset = 0; ; offset += 1000) {
    const rows =
      checkDb(
        await ctx.db
          .from("newsletter_subscriptions")
          .select("email")
          .eq("status", "subscribed")
          .order("email")
          .range(offset, offset + 999),
      ) ?? [];
    for (const row of rows) {
      if (recipients.length >= 10000)
        throw new AppError("NEWSLETTER_LIMIT", "This list is too large to send as one newsletter.");
      const token = randomBytes(32).toString("hex");
      recipients.push({
        email: row.email,
        token_hash: ctx.hash(`newsletter-unsubscribe:${token}`),
        unsubscribe_url: `${ctx.origin}/api/newsletter/unsubscribe?token=${token}`,
      });
    }
    if (rows.length < 1000) break;
  }

  const result = checkDb(
    await ctx.db.rpc("queue_newsletter_campaign_with_cta", {
      p_actor: actor.id,
      p_campaign: input.id,
      p_subject: input.subject,
      p_body: input.body,
      p_recipients: recipients,
      p_cta_label: input.ctaLabel ?? null,
      p_cta_url: input.ctaUrl ?? null,
    }),
  ) as { queued: number; already_queued: boolean };
  return { ...result, message: `Newsletter queued for ${result.queued} confirmed subscribers.` };
}
