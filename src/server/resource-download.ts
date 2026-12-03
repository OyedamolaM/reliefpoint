import { randomUUID } from "node:crypto";
import { z } from "zod";
import { freeResources, isFreeResourceId } from "@/lib/free-resources";
import { AppError, checkDb, requireDb } from "./errors";
import type { Context } from "./session";
import { rate } from "./session";
import { createFreeResourcePdf } from "./free-resources";
import { paystack } from "./payments";

const contactSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(180).transform((value) => value.toLowerCase()),
  phone: z.string().trim().regex(/^\+?[0-9 ()-]{7,30}$/),
});

export async function publicResources(ctx: Context) {
  return { resources: requireDb(await ctx.db.from("digital_resources").select("id,title,slug,description,access_mode,price_kobo").eq("active", true).order("created_at", { ascending: false })) };
}

function pdfResponse(ctx: Context, pdf: Uint8Array, filename: string) {
  ctx.headers.set("Content-Type", "application/pdf");
  ctx.headers.set("Content-Disposition", `attachment; filename="${filename.replace(/[^a-z0-9-]/gi, "-")}.pdf"`);
  ctx.headers.set("Content-Length", String(pdf.byteLength));
  ctx.headers.set("X-Content-Type-Options", "nosniff");
  ctx.headers.set("Cache-Control", "private, no-store");
  return new Response(Buffer.from(pdf), { headers: ctx.headers });
}

export async function downloadFreeResource(ctx: Context, body: unknown) {
  const input = z.object({ resource: z.string().max(40).optional(), resource_id: z.string().uuid().optional(), ...contactSchema.shape }).parse(body);
  const email = input.email.toLowerCase();
  await rate(ctx, "free-resource-download", 5, 3600, email);

  if (input.resource_id) {
    const resource = requireDb(await ctx.db.from("digital_resources").select("id,title,slug,description,access_mode,file_path,active").eq("id", input.resource_id).eq("active", true).maybeSingle());
    if (!resource || resource.access_mode !== "free") throw new AppError("RESOURCE_UNAVAILABLE", "This free resource is no longer available.", 404);
    const lead = requireDb(await ctx.db.from("contact_messages").insert({ name: input.name, email, message: `Requested resource: ${resource.title}\nPhone: ${input.phone}` }).select("id").single());
    const notice = await ctx.db.from("notification_outbox").insert({ dedupe: `digital-resource-free:${lead.id}`, email: process.env["SUPPORT_EMAIL"] || "support@reliefpointpharmacy.com", subject: `Free resource requested: ${resource.title}`, body: `${input.name} downloaded ${resource.title}. Email: ${email}. Phone: ${input.phone}.` });
    if (notice.error) console.error("Digital resource notification could not be queued.");
    const file = requireDb(await ctx.db.storage.from("digital-resources").download(resource.file_path));
    return pdfResponse(ctx, Buffer.from(await file.arrayBuffer()), resource.slug ?? resource.title);
  }

  if (!input.resource || !isFreeResourceId(input.resource)) throw new AppError("RESOURCE_UNAVAILABLE", "Choose one of the available free guides.");
  const resource = freeResources[input.resource];
  const lead = requireDb(await ctx.db.from("contact_messages").insert({ name: input.name, email, message: `Requested resource: ${resource.title}\nPhone: ${input.phone}` }).select("id").single());
  checkDb(await ctx.db.from("notification_outbox").insert([
    { dedupe: `free-resource-lead:${lead.id}`, email: process.env["SUPPORT_EMAIL"] || "support@reliefpointpharmacy.com", subject: `Free guide requested: ${resource.title}`, body: `${input.name} requested “${resource.title}”. Email: ${email}. Phone: ${input.phone}. Find the request in Administration > Enquiries.` },
    { dedupe: `free-resource-email:${lead.id}`, email, subject: `Your free guide: ${resource.title} — ReliefPoint Pharmacy`, body: input.resource, kind: "resource" },
  ]));
  return pdfResponse(ctx, await createFreeResourcePdf(input.resource), `ReliefPoint-${input.resource}`);
}

export async function beginResourcePurchase(ctx: Context, body: unknown) {
  const input = z.object({ resource_id: z.string().uuid(), request_id: z.string().uuid(), ...contactSchema.shape }).parse(body);
  await rate(ctx, "digital-resource-purchase", 6, 3600, input.email.toLowerCase());
  const resource = requireDb(await ctx.db.from("digital_resources").select("id,title,price_kobo,access_mode,active").eq("id", input.resource_id).eq("active", true).maybeSingle());
  if (!resource || resource.access_mode !== "paid") throw new AppError("RESOURCE_UNAVAILABLE", "This paid resource is no longer available.", 404);
  const existing = checkDb(await ctx.db.from("digital_resource_purchases").select("id,reference,authorization_url,status,amount_kobo,email").eq("request_id", input.request_id).maybeSingle());
  if (existing) {
    if (existing.email !== input.email.toLowerCase() || Number(existing.amount_kobo) !== Number(resource.price_kobo)) throw new AppError("RESOURCE_PURCHASE_CONFLICT", "Refresh the page and try again.", 409);
    if (existing.status === "paid") return { paid: true };
    if (existing.authorization_url) return { url: existing.authorization_url };
  }
  const reference = existing?.reference ?? `ER-${randomUUID().replaceAll("-", "")}`;
  const purchase = existing ?? requireDb(await ctx.db.from("digital_resource_purchases").insert({ request_id: input.request_id, resource_id: resource.id, reference, name: input.name, email: input.email.toLowerCase(), phone: input.phone, amount_kobo: resource.price_kobo, status: "pending" }).select("id,reference,authorization_url,status,amount_kobo,email").single());
  const initialized = await paystack("/transaction/initialize", {
    email: purchase.email,
    amount: String(purchase.amount_kobo),
    currency: "NGN",
    reference,
    channels: ["card", "bank", "bank_transfer", "ussd"],
    callback_url: `${ctx.origin}/api/resources/callback`,
    metadata: { resource_purchase_id: purchase.id, resource_id: resource.id },
  });
  const checkoutUrl = new URL(String(initialized.authorization_url));
  if (checkoutUrl.protocol !== "https:" || !["checkout.paystack.com", "paystack.com"].some((host) => checkoutUrl.hostname === host || checkoutUrl.hostname.endsWith(`.${host}`))) throw new AppError("PAYMENT_PENDING", "We couldn’t open the secure payment page. Please try again.", 503);
  checkDb(await ctx.db.from("digital_resource_purchases").update({ authorization_url: checkoutUrl.toString() }).eq("id", purchase.id));
  return { url: checkoutUrl.toString() };
}

export async function reconcileResourcePayment(ctx: Context, reference: string) {
  if (!/^ER-[a-f0-9]{32}$/i.test(reference)) throw new AppError("RESOURCE_PAYMENT_NOT_FOUND", "This payment could not be found.", 404);
  const purchase = checkDb(await ctx.db.from("digital_resource_purchases").select("*").eq("reference", reference).maybeSingle());
  if (!purchase) throw new AppError("RESOURCE_PAYMENT_NOT_FOUND", "This payment could not be found.", 404);
  if (purchase.status === "paid") {
    await queueResourcePurchaseEmail(ctx, purchase);
    return purchase;
  }
  const transaction = await paystack(`/transaction/verify/${encodeURIComponent(reference)}`);
  if (transaction.status !== "success" || transaction.reference !== reference || transaction.currency !== "NGN" || Number(transaction.amount) !== Number(purchase.amount_kobo)) {
    if (["failed", "abandoned"].includes(String(transaction.status))) checkDb(await ctx.db.from("digital_resource_purchases").update({ status: "failed" }).eq("id", purchase.id).eq("status", "pending"));
    throw new AppError("RESOURCE_PAYMENT_PENDING", "We couldn’t confirm the payment yet. The download link will be emailed after confirmation.", 409);
  }
  checkDb(await ctx.db.from("digital_resource_purchases").update({ status: "paid", paid_at: new Date().toISOString(), provider_transaction_id: String(transaction.id) }).eq("id", purchase.id).eq("status", "pending"));
  await queueResourcePurchaseEmail(ctx, purchase);
  return purchase;
}

async function queueResourcePurchaseEmail(ctx: Context, purchase: { id: string; email: string }) {
  checkDb(await ctx.db.from("notification_outbox").upsert({ dedupe: `ebook-purchase:${purchase.id}`, email: purchase.email, subject: "Your ebook is ready — ReliefPoint Pharmacy", body: purchase.id, kind: "ebook_purchase" }, { onConflict: "dedupe", ignoreDuplicates: true }));
}

export async function resourcePaymentCallback(ctx: Context, reference: string) {
  let state = "pending";
  try { await reconcileResourcePayment(ctx, reference); state = "confirmed"; } catch { /* The email link is sent only after a verified payment. */ }
  ctx.headers.set("Location", `${ctx.origin}/?ebook-payment=${state}#free-resources`);
  return new Response(null, { status: 303, headers: ctx.headers });
}

export async function downloadPaidResource(ctx: Context, token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) throw new AppError("RESOURCE_LINK_UNAVAILABLE", "This download link is invalid or expired.", 404);
  const path = requireDb(await ctx.db.rpc("consume_digital_resource_download", { p_token_hash: ctx.hash(token) }));
  const row = Array.isArray(path) ? path[0] : path;
  if (!row?.file_path) throw new AppError("RESOURCE_LINK_UNAVAILABLE", "This download link is invalid or expired.", 404);
  const file = requireDb(await ctx.db.storage.from("digital-resources").download(row.file_path));
  return pdfResponse(ctx, Buffer.from(await file.arrayBuffer()), String(row.title || "ReliefPoint-resource"));
}
