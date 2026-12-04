import { receiptSchema, receiptNumbers, receiptDate, trackingLabel } from "@/lib/receipt";
import { formatNaira } from "@/lib/commerce";
import { checkDb, requireDb } from "./errors";
import { receiptPdf } from "./receipts";
import { createFreeResourcePdf } from "./free-resources";
import { freeResources, isFreeResourceId } from "@/lib/free-resources";
import type { Context } from "./session";

export const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!,
  );

type Email = {
  title: string;
  greeting?: string;
  paragraphs: string[];
  details?: [string, string][];
  trackingUrl?: string;
  receiptUrl?: string;
  actions?: [string, string][];
  newsletter?: boolean;
  origin: string;
};
export function emailTemplate(email: Email) {
  const esc = escapeHtml;
  const button = (text: string, href: string) =>
    `<a href="${esc(href)}" style="display:inline-block;margin:8px 8px 8px 0;padding:14px 20px;background:#B9FF00;color:#10235f;text-decoration:none;border-radius:8px;font-weight:bold">${esc(text)}</a>`;
  const htmlContent = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F3F6FA;color:#10235f;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#fff;border-radius:16px;overflow:hidden">
<tr><td style="padding:26px;background:#fff;color:#102768"><img src="${esc(email.origin)}/reliefpoint-logo.png" alt="ReliefPoint Pharmacy" width="88" height="45" style="vertical-align:middle;border:0;margin-right:10px"><strong style="font-size:22px">ReliefPoint Pharmacy</strong></td></tr>
<tr><td style="padding:28px"><h1 style="margin:0 0 20px;font-size:25px;line-height:1.3">${esc(email.title)}</h1>
${email.greeting ? `<p>Hello ${esc(email.greeting)},</p>` : ""}
${email.paragraphs.map((text) => `<p style="font-size:15px;line-height:1.7;white-space:pre-line">${esc(text)}</p>`).join("")}
${email.details?.length ? `<table width="100%" cellpadding="10" cellspacing="0" style="border-collapse:collapse;background:#F3F6FA;font-size:14px">${email.details.map(([label, value]) => `<tr><th align="left" style="vertical-align:top;border-bottom:1px solid #e1e7f0;font-weight:normal">${esc(label)}</th><td align="right" style="border-bottom:1px solid #e1e7f0;word-break:break-word;font-weight:bold">${esc(value)}</td></tr>`).join("")}</table>` : ""}
<div style="padding:14px 0">${email.trackingUrl ? button("Track order", email.trackingUrl) : ""}${email.receiptUrl ? button("View receipt", email.receiptUrl) : ""}${email.actions?.map(([label, href]) => button(label, href)).join("") ?? ""}</div>
${email.trackingUrl ? '<p style="font-size:12px;line-height:1.6;color:#526584">These private links expire after 30 minutes. If a link expires, sign in or request a fresh link using your order reference and checkout email.</p>' : ""}
<p style="font-size:14px;line-height:1.7">Need help? <a style="color:#173FC5" href="mailto:support@reliefpointpharmacy.com">support@reliefpointpharmacy.com</a><br>+234 706 589 9908</p></td></tr>
<tr><td style="padding:20px 28px;background:#F3F6FA;font-size:12px;line-height:1.7;color:#526584">Relief Point Pharmacy<br>${email.newsletter ? "You are receiving this because you subscribed to ReliefPoint Pharmacy news." : "This is a service email about your account or purchase."}<br><a href="${esc(email.origin)}/privacy-policy" style="color:#173FC5">Privacy policy</a></td></tr>
</table></td></tr></table></body></html>`;
  const textContent = [
    email.title,
    email.greeting ? `Hello ${email.greeting},` : "",
    ...email.paragraphs,
    ...(email.details ?? []).map(([label, value]) => `${label}: ${value}`),
    email.trackingUrl
      ? `Track order (private link, valid for 30 minutes): ${email.trackingUrl}`
      : "",
    email.receiptUrl ? `View receipt: ${email.receiptUrl}` : "",
    ...(email.actions ?? []).map(([label, href]) => `${label}: ${href}`),
    "Relief Point Pharmacy",
    "support@reliefpointpharmacy.com | +234 706 589 9908",
  ]
    .filter(Boolean)
    .join("\n\n");
  return { htmlContent, textContent };
}

export type OutboxMessage = {
  id: string;
  email: string;
  subject: string;
  body: string;
  kind?: string;
  cta_label?: string | null;
  cta_url?: string | null;
  order_id?: string | null;
  event_id?: string | null;
  link_expires_at?: string | null;
};
export async function prepareNotification(ctx: Context, message: OutboxMessage) {
  const email: Email = {
    title: message.subject.replace(/ — ReliefPoint Pharmacy$/, ""),
    paragraphs: [message.body],
    origin: ctx.origin,
  };
  let subject = message.subject;
  let attachment: { name: string; content: string }[] | undefined;
  if (message.kind === "newsletter") {
    const confirmation = message.body.match(/https?:\/\/\S+/)?.[0]?.replace(/[.)]+$/, "");
    const unsubscribe = message.body
      .match(/unsubscribe at any time:\s*(https?:\/\/\S+)/i)?.[1]
      ?.replace(/[.)]+$/, "");
    email.title = "Confirm your newsletter subscription";
    email.paragraphs = [
      "Please confirm that you want to receive occasional pharmacy news and offers from ReliefPoint Pharmacy.",
      "If you did not request this, you can ignore this email. You can unsubscribe whenever you like.",
    ];
    email.actions = [
      ...(confirmation ? [["Confirm subscription", confirmation] as [string, string]] : []),
      ...(unsubscribe ? [["Unsubscribe", unsubscribe] as [string, string]] : []),
    ];
  }
  if (message.kind === "newsletter_campaign") {
    const unsubscribe = message.body.match(/(?:^|\n)Unsubscribe:\s*(https?:\/\/\S+)/i)?.[1];
    email.title = message.subject;
    email.newsletter = true;
    email.paragraphs = [message.body.replace(/\n\nUnsubscribe:\s*https?:\/\/\S+\s*$/i, "")];
    const ctaUrl = message.cta_url?.startsWith("/")
      ? `${ctx.origin}${message.cta_url}`
      : message.cta_url;
    email.actions = [
      ...(message.cta_label && ctaUrl ? [[message.cta_label, ctaUrl] as [string, string]] : []),
      ...(unsubscribe ? [["Unsubscribe", unsubscribe] as [string, string]] : []),
    ];
  }
  if (message.kind === "resource" && isFreeResourceId(message.body)) {
    const resource = freeResources[message.body];
    email.title = resource.title;
    email.paragraphs = [
      "Thank you for requesting this free ReliefPoint guide. A copy is attached to this email.",
      "The guide is general information and does not replace advice from your pharmacist or doctor.",
    ];
    attachment = [
      {
        name: `ReliefPoint-${message.body}.pdf`,
        content: Buffer.from(await createFreeResourcePdf(message.body)).toString("base64"),
      },
    ];
  }
  if (message.kind === "ebook_purchase") {
    const purchase = requireDb(await ctx.db.from("digital_resource_purchases").select("id,name,status,resource_id").eq("id", message.body).single());
    if (purchase.status !== "paid") throw new Error("The ebook payment is not confirmed.");
    const resource = requireDb(await ctx.db.from("digital_resources").select("title,active").eq("id", purchase.resource_id).single());
    if (!resource.active) throw new Error("The purchased resource is not currently available.");
    let expires = message.link_expires_at;
    if (!expires || Date.parse(expires) <= Date.now()) {
      expires = new Date(Date.now() + 7 * 86400000).toISOString();
      checkDb(await ctx.db.from("notification_outbox").update({ link_expires_at: expires }).eq("id", message.id));
    }
    const token = ctx.hash(`ebook-download:${message.id}:${purchase.id}:${expires}`);
    checkDb(await ctx.db.from("digital_resource_download_tokens").upsert({ token_hash: ctx.hash(token), purchase_id: purchase.id, expires_at: expires, max_downloads: 5 }, { onConflict: "token_hash" }));
    email.title = "Your ebook is ready";
    email.greeting = purchase.name;
    email.paragraphs = [`Your payment is confirmed for “${resource.title}”. Use the secure link below to download your PDF.`, "The download link expires in 7 days and allows up to 5 downloads."];
    email.actions = [["Download ebook", `${ctx.origin}/api/resources/file?token=${token}`]];
  }
  if (message.order_id) {
    const order = requireDb(
      await ctx.db
        .from("orders")
        .select(
          "id,reference,public_reference,contact,fulfillment_status,prescription_status,needs_prescription,zone_snapshot",
        )
        .eq("id", message.order_id)
        .single(),
    );
    // Reuse this expiry/token on retries. Only its hash is stored in tracking_tokens.
    let expires = message.link_expires_at;
    if (!expires || Date.parse(expires) <= Date.now()) {
      expires = new Date(Date.now() + 30 * 60000).toISOString();
      checkDb(
        await ctx.db
          .from("notification_outbox")
          .update({ link_expires_at: expires })
          .eq("id", message.id),
      );
    }
    const token = ctx.hash(`order-email:${message.id}:${order.id}:${expires}`);
    checkDb(
      await ctx.db
        .from("tracking_tokens")
        .upsert({ hash: ctx.hash(token), order_id: order.id, expires_at: expires }),
    );
    const url = `${ctx.origin}/orders/${order.id}?token=${token}`;
    email.trackingUrl = url;
    email.greeting = order.contact.name;
    email.details = [["Order reference", order.public_reference ?? order.reference]];
    if (message.kind === "receipt") {
      const row = requireDb(
        await ctx.db.from("receipts").select("document").eq("order_id", order.id).single(),
      );
      const receipt = receiptNumbers(receiptSchema.parse(row.document), order.public_reference);
      email.title = receipt.test_mode ? "Test payment confirmed" : "Payment received. Thank you!";
      email.paragraphs = [
        "Your payment has been confirmed. Your itemised receipt is attached as a PDF and is also available on your order page.",
        order.needs_prescription && order.prescription_status !== "approved"
          ? "Your order is on hold for pharmacist approval before dispatch."
          : order.fulfillment_status === "exception"
            ? "Your payment is confirmed. Our team is checking availability before preparation."
            : "We’re preparing your order. We’ll email you with updates.",
      ];
      email.details.push(
        ["Receipt number", receipt.number],
        ["Paid on", receiptDate(receipt.paid_at) + " WAT"],
        ["Subtotal", formatNaira(receipt.subtotal / 100)],
        ["Delivery", formatNaira(receipt.delivery / 100)],
        ...(receipt.processing > 0
          ? [["Processing fee", formatNaira(receipt.processing / 100)] as [string, string]]
          : []),
        ["Total paid", formatNaira(receipt.total / 100)],
      );
      email.receiptUrl = `${url}#receipt`;
      attachment = [
        {
          name: `ReliefPoint-${receipt.reference}.pdf`,
          content: Buffer.from(await receiptPdf(receipt)).toString("base64"),
        },
      ];
      subject = receipt.test_mode
        ? "Test payment receipt — ReliefPoint Pharmacy"
        : "Your payment receipt — ReliefPoint Pharmacy";
    } else if (message.kind === "delivery" && message.event_id) {
      const event = requireDb(
        await ctx.db
          .from("delivery_events")
          .select("status,note,courier,tracking_reference,estimated_delivery,created_at")
          .eq("id", message.event_id)
          .eq("order_id", order.id)
          .single(),
      );
      const label =
        order.zone_snapshot?.fulfillment_method === "pickup" && event.status === "delivered"
          ? "Collected"
          : trackingLabel(event.status);
      const pickupReady =
        order.zone_snapshot?.fulfillment_method === "pickup" &&
        event.status === "processing" &&
        event.note.startsWith("Ready for pickup");
      email.title =
        event.status === "dispatched"
          ? "Your order is on its way"
          : pickupReady
            ? "Your order is ready for pickup"
            : label;
      // Notes may contain health information. Keep them behind the secure order link.
      email.paragraphs = [
        event.status === "dispatched"
          ? message.body
          : pickupReady
            ? message.body
            : "Your pharmacy team has updated your delivery. Open your order to view the full update.",
      ];
      email.details.push(
        ["Order status", pickupReady ? "Ready for pickup" : label],
        ["Updated", receiptDate(event.created_at) + " WAT"],
      );
      if (event.estimated_delivery)
        email.details.push(["Estimated delivery time", event.estimated_delivery]);
      if (event.courier) email.details.push(["Courier", event.courier]);
      if (event.tracking_reference)
        email.details.push(["Tracking reference", event.tracking_reference]);
      subject = `${email.title} — ReliefPoint Pharmacy`;
    }
  }
  return {
    sender: { name: "ReliefPoint Pharmacy", email: "support@reliefpointpharmacy.com" },
    replyTo: { email: "support@reliefpointpharmacy.com" },
    to: [{ email: message.email }],
    subject,
    ...emailTemplate(email),
    ...(attachment ? { attachment } : {}),
    headers: { idempotencyKey: message.id },
  };
}
