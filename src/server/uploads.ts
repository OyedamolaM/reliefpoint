import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { AppError, checkDb, requireDb } from "./errors";
import { z } from "zod";
import { ownedOrder } from "./payments";
import { audit, rate, requireStaff, type Context } from "./session";

export function detectFile(bytes: Uint8Array) {
  if (Buffer.from(bytes.subarray(0, 5)).toString() === "%PDF-") return "application/pdf";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (Buffer.from(bytes.subarray(0, 8)).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])))
    return "image/png";
  return null;
}
export async function uploadTicket(ctx: Context, body: unknown) {
  const input = z
    .object({
      kind: z.enum(["media", "prescription", "payment", "prescription_request", "ebook"]),
      size: z.number().int().positive().max(10485760),
      mime: z.enum(["application/pdf", "image/jpeg", "image/png"]),
      order_id: z.string().uuid().optional(),
      request_metadata: z
        .object({
          name: z.string().trim().min(2).max(100),
          email: z
            .string()
            .trim()
            .email()
            .max(180)
            .transform((value) => value.toLowerCase()),
          phone: z.string().trim().min(7).max(30),
          product_name: z.string().trim().max(150).default(""),
          request_description: z.string().trim().min(5).max(1500),
        })
        .optional(),
    })
    .parse(body);
  const staff =
    input.kind === "media" || input.kind === "payment" || input.kind === "ebook"
      ? await requireStaff(
          ctx,
          input.kind === "payment" || input.kind === "ebook"
            ? ["owner", "admin"]
            : ["owner", "admin", "editor", "pharmacist"],
        )
      : null;
  await rate(ctx, "upload-ticket", staff ? 60 : 5, 600, staff?.id ?? ctx.guestHash);
  await rate(ctx, "upload-ip", staff ? 120 : 30, 600);
  if (
    (!input.kind.startsWith("prescription") && input.kind !== "ebook" && input.mime === "application/pdf") ||
    (input.kind === "ebook" && input.mime !== "application/pdf") ||
    (input.kind.startsWith("prescription") && input.size > 5242880)
  )
    throw new AppError("FILE_INVALID", "Choose a supported file within the upload limit.");
  if (input.kind === "prescription") await ownedOrder(ctx, input.order_id ?? "");
  if (input.kind === "prescription_request" && !input.request_metadata)
    throw new AppError("REQUEST_INVALID", "Enter your contact details and what you need.");
  if (input.kind !== "prescription_request" && input.request_metadata)
    throw new AppError("REQUEST_INVALID", "This prescription request is invalid.");
  if (input.kind === "payment") {
    const order = requireDb(
      await ctx.db
        .from("orders")
        .select("created_by,payment_status")
        .eq("id", z.string().uuid().parse(input.order_id))
        .single(),
    );
    if (!order.created_by || order.payment_status !== "pending")
      throw new AppError(
        "UPLOAD_UNAVAILABLE",
        "Payment photos can be added before confirming this payment.",
      );
  }
  const path = randomUUID();
  const ticket = requireDb(
    await ctx.db
      .from("upload_tickets")
      .insert({
        path,
        owner_key: staff?.id ?? ctx.guestHash,
        ...input,
        request_metadata: input.request_metadata ?? null,
      })
      .select("id")
      .single(),
  );
  const signed = requireDb(
    await ctx.db.storage.from("upload-quarantine").createSignedUploadUrl(path, { upsert: false }),
  );
  return { id: ticket.id, url: signed.signedUrl };
}
export async function finalizeUpload(ctx: Context, body: unknown) {
  const { id } = z.object({ id: z.string().uuid() }).parse(body);
  const ticket = checkDb(
    await ctx.db
      .from("upload_tickets")
      .select("*")
      .eq("id", id)
      .eq("used", false)
      .gt("expires_at", new Date().toISOString())
      .maybeSingle(),
  );
  if (!ticket)
    throw new AppError("UPLOAD_EXPIRED", "This upload has expired. Please select your file again.");
  const staff =
    ticket.kind === "media" || ticket.kind === "payment" || ticket.kind === "ebook"
      ? await requireStaff(
          ctx,
          ticket.kind === "payment" || ticket.kind === "ebook"
            ? ["owner", "admin"]
            : ["owner", "admin", "editor", "pharmacist"],
        )
      : null;
  if (ticket.owner_key !== (staff?.id ?? ctx.guestHash))
    throw new AppError("FORBIDDEN", "This upload isn’t available.", 403);
  const claimed = checkDb(
    await ctx.db
      .from("upload_tickets")
      .update({ used: true })
      .eq("id", id)
      .eq("used", false)
      .select("id")
      .maybeSingle(),
  );
  if (!claimed)
    throw new AppError(
      "UPLOAD_EXPIRED",
      "This upload was already processed. Please refresh the order.",
    );
  const blob = requireDb(await ctx.db.storage.from("upload-quarantine").download(ticket.path));
  if (blob.size !== ticket.size)
    throw new AppError(
      "FILE_INVALID",
      "This upload was incomplete. Please select your file again.",
    );
  const form = new FormData();
  form.set("file", new File([blob], "upload", { type: ticket.mime }));
  if (ticket.order_id) form.set("order_id", ticket.order_id);
  if (ticket.request_metadata)
    form.set("request_metadata", JSON.stringify(ticket.request_metadata));
  try {
    return await upload(
      {
        ...ctx,
        request: new Request(ctx.request.url, {
          method: "POST",
          body: form,
          headers: ctx.request.headers.has("x-order-token")
            ? { "x-order-token": ctx.request.headers.get("x-order-token")! }
            : {},
        }),
      },
      ticket.kind,
    );
  } finally {
    await ctx.db.storage.from("upload-quarantine").remove([ticket.path]);
  }
}
async function upload(ctx: Context, kind: string) {
  const staff =
    kind === "media" || kind === "payment" || kind === "ebook"
      ? await requireStaff(
          ctx,
          kind === "payment" || kind === "ebook"
            ? ["owner", "admin"]
            : ["owner", "admin", "editor", "pharmacist"],
        )
      : null;
  await rate(ctx, "upload", staff ? 60 : 5, 600, staff?.id ?? ctx.guestHash);
  const form = await ctx.request.formData();
  const file = form.get("file");
  if (
    !(file instanceof File) ||
    !file.size ||
    file.size > (kind === "prescription" ? 5 : 10) * 1024 * 1024
  )
    throw new AppError(
      "FILE_SIZE",
      `Choose a file up to ${kind.startsWith("prescription") ? 5 : 10} MB.`,
    );
  const bytes = Buffer.from(await file.arrayBuffer());
  const mime = detectFile(bytes);
  if (
    !mime ||
    (!kind.startsWith("prescription") && kind !== "ebook" && mime === "application/pdf") ||
    (kind === "ebook" && mime !== "application/pdf")
  )
    throw new AppError(
      "FILE_TYPE",
      kind === "ebook"
        ? "Choose a PDF ebook."
        : kind !== "prescription"
          ? "Choose a JPEG or PNG photo."
          : "Choose a PDF, JPEG or PNG prescription.",
    );
  const db = ctx.db;
  if (kind === "ebook") {
    const path = `${staff!.id}/${randomUUID()}.pdf`;
    checkDb(
      await db.storage.from("digital-resources").upload(path, bytes, {
        contentType: "application/pdf",
        cacheControl: "no-store",
        upsert: false,
      }),
    );
    await audit(ctx, staff!.id, "upload", "digital_resource", path);
    return { path };
  }
  if (kind === "payment") {
    const orderId = z.string().uuid().parse(form.get("order_id"));
    const order = requireDb(
      await db.from("orders").select("created_by,payment_status").eq("id", orderId).single(),
    );
    if (!order.created_by || order.payment_status !== "pending")
      throw new AppError("UPLOAD_UNAVAILABLE", "This payment can’t receive photos now.");
    const image = await compressPaymentPhoto(bytes);
    const path = `${orderId}/${randomUUID()}.webp`;
    checkDb(
      await db.storage
        .from("payment-evidence")
        .upload(path, image, { contentType: "image/webp", upsert: false }),
    );
    const result = await db
      .from("payment_evidence")
      .insert({ order_id: orderId, actor: staff!.id, path })
      .select("id")
      .single();
    if (result.error) {
      await db.storage.from("payment-evidence").remove([path]);
      checkDb(result);
    }
    await audit(ctx, staff!.id, "payment_photo_uploaded", "orders", orderId);
    return { id: requireDb(result).id };
  }
  if (kind === "prescription") {
    const order = await ownedOrder(ctx, String(form.get("order_id")));
    if (
      !order.needs_prescription ||
      ["dispatched", "delivered", "cancelled"].includes(order.fulfillment_status)
    )
      throw new AppError("UPLOAD_UNAVAILABLE", "This order cannot receive a prescription now.");
    const path = `${order.id}/${randomUUID()}.${mime === "application/pdf" ? "pdf" : mime === "image/jpeg" ? "jpg" : "png"}`;
    checkDb(
      await db.storage
        .from("prescriptions")
        .upload(path, bytes, { contentType: mime, upsert: false }),
    );
    const record = await db.rpc("attach_prescription", {
      p_order: order.id,
      p_path: path,
      p_mime: mime,
    });
    if (record.error) {
      await db.storage.from("prescriptions").remove([path]);
      checkDb(record);
    }
    return { id: record.data, message: "Your prescription was uploaded securely." };
  }
  if (kind === "prescription_request") {
    const metadata = z
      .object({
        name: z.string().trim().min(2).max(100),
        email: z.string().trim().email().max(180),
        phone: z.string().trim().min(7).max(30),
        product_name: z.string().trim().max(150).default(""),
        request_description: z.string().trim().min(5).max(1500),
      })
      .parse(JSON.parse(String(form.get("request_metadata") ?? "{}")));
    let content: Buffer;
    let storedMime = mime;
    let extension = mime === "application/pdf" ? "pdf" : mime === "image/jpeg" ? "jpg" : "png";
    if (mime === "application/pdf") content = bytes;
    else {
      try {
        content = await sharp(bytes, { limitInputPixels: 24000000 })
          .rotate()
          .resize({ width: 1800, height: 1800, fit: "inside", withoutEnlargement: true })
          .jpeg({ quality: 78, mozjpeg: true })
          .toBuffer();
        storedMime = "image/jpeg";
        extension = "jpg";
      } catch {
        throw new AppError("PHOTO_INVALID", "We couldn’t read that photo. Please choose another.");
      }
    }
    const path = `requests/${randomUUID()}.${extension}`;
    checkDb(
      await db.storage.from("prescriptions").upload(path, content, {
        contentType: storedMime,
        upsert: false,
      }),
    );
    const { data: authData } = await ctx.auth.auth.getUser();
    const result = await db
      .from("prescription_requests")
      .insert({
        ...metadata,
        path,
        mime: storedMime,
        customer_id: authData.user?.id ?? null,
      })
      .select("id")
      .single();
    if (result.error) {
      await db.storage.from("prescriptions").remove([path]);
      checkDb(result);
    }
    const requestId = requireDb(result).id;
    const notice = await db.from("notification_outbox").insert([
      {
        dedupe: `prescription-request:${requestId}`,
        email: process.env["SUPPORT_EMAIL"] || "support@reliefpointpharmacy.com",
        subject: "New prescription request — ReliefPoint Pharmacy",
        body: `A customer submitted a prescription request. Review it in Administration > Prescriptions. Customer: ${metadata.name} (${metadata.email}, ${metadata.phone}). ${metadata.product_name ? `Requested item: ${metadata.product_name}.` : "The customer has not named a specific product."}`,
      },
      {
        dedupe: `prescription-request-received:${requestId}`,
        email: metadata.email,
        subject: "We received your prescription — ReliefPoint Pharmacy",
        body: `Hello ${metadata.name}, we received your prescription request. A pharmacist will review it and contact you about your request. You do not need to place an order yet.`,
      },
    ]);
    if (notice.error) console.error("Prescription request notification could not be queued.");
    return { id: requestId, message: "Your prescription request was sent securely." };
  }
  const key = `${staff!.id}/${randomUUID()}`;
  const images: Record<string, string> = {};
  for (const [label, width] of [
    ["small", 320],
    ["medium", 800],
    ["large", 1400],
  ] as const) {
    let image: Buffer;
    try {
      image = await sharp(bytes, { limitInputPixels: 24000000 })
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer();
    } catch {
      throw new AppError(
        "PHOTO_INVALID",
        "We couldn’t read that photo. Please choose another JPEG or PNG.",
      );
    }
    const path = `${key}-${label}.webp`;
    checkDb(
      await db.storage.from("pharmacy-media").upload(path, image, {
        contentType: "image/webp",
        cacheControl: "31536000",
        upsert: false,
      }),
    );
    images[label] = db.storage.from("pharmacy-media").getPublicUrl(path).data.publicUrl;
  }
  await audit(ctx, staff!.id, "upload", "media", key);
  return { images };
}
export async function compressPaymentPhoto(bytes: Uint8Array) {
  try {
    const image = await sharp(bytes, { limitInputPixels: 24000000 })
      .rotate()
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 78 })
      .toBuffer();
    if (image.length > 3145728) throw new Error("size");
    return image;
  } catch {
    throw new AppError(
      "PHOTO_INVALID",
      "We couldn’t read that photo. Please choose another JPEG or PNG.",
    );
  }
}
export async function paymentEvidenceLink(ctx: Context, id: string) {
  const actor = await requireStaff(ctx, ["owner", "admin"]);
  const record = requireDb(
    await ctx.db
      .from("payment_evidence")
      .select("path,order_id")
      .eq("id", z.string().uuid().parse(id))
      .single(),
  );
  const file = requireDb(
    await ctx.db.storage.from("payment-evidence").createSignedUrl(record.path, 60),
  );
  await audit(ctx, actor.id, "payment_photo_viewed", "orders", record.order_id);
  return { url: file.signedUrl };
}
export function assertMedia(url: string) {
  if (["/pcn-logo.webp", "/acpn-logo.jpg", "/psn-logo.jpg"].includes(url)) return;
  const parsed = new URL(url);
  const base = new URL(process.env["SUPABASE_URL"]!);
  if (
    parsed.origin !== base.origin ||
    !parsed.pathname.startsWith("/storage/v1/object/public/pharmacy-media/") ||
    !parsed.pathname.endsWith(".webp")
  )
    throw new AppError("PHOTO_REQUIRED", "Upload a photo from your device before saving.");
}
