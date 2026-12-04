import { receiptNumbers } from "@/lib/receipt";
import { z } from "zod";
import { verifiedPaymentStatuses, unverifiedPaymentStatuses } from "@/lib/order-groups";
import { randomBytes } from "node:crypto";
import { AppError, checkDb, requireDb } from "./errors";
import { identity, rate, type Context } from "./session";
import { ownedOrder, reconcile } from "./payments";

export async function accessibleOrder(ctx: Context, id: string, trackingToken?: string) {
  z.string().uuid().parse(id);
  if (trackingToken && !/^[a-f0-9]{64}$/.test(trackingToken))
    throw new AppError(
      "LINK_EXPIRED",
      "This tracking link has expired. Please request a new one.",
      401,
    );
  let order;
  if (trackingToken) {
    const token = checkDb(
      await ctx.db
        .from("tracking_tokens")
        .select("order_id")
        .eq("hash", ctx.hash(trackingToken))
        .gt("expires_at", new Date().toISOString())
        .maybeSingle(),
    );
    if (!token || token.order_id !== id)
      throw new AppError(
        "LINK_EXPIRED",
        "This tracking link has expired. Please request a new one.",
        401,
      );
    order = requireDb(await ctx.db.from("orders").select("*").eq("id", id).single());
  } else order = await ownedOrder(ctx, id);
  return order;
}
export async function orderDetails(ctx: Context, id: string, trackingToken?: string) {
  const order = await accessibleOrder(ctx, id, trackingToken);
  const items = requireDb(
    await ctx.db
      .from("order_items")
      .select("id,product_id,name,quantity,price_kobo,prescription,cancelled_quantity")
      .eq("order_id", id),
  );
  const events = requireDb(
    await ctx.db
      .from("delivery_events")
      .select("id,status,note,courier,tracking_reference,estimated_delivery,created_at")
      .eq("order_id", id)
      .order("created_at"),
  );
  const prescriptions = requireDb(
    await ctx.db.from("prescriptions").select("id,created_at,notes,reviewed_at").eq("order_id", id),
  );
  const refunds = requireDb(
    await ctx.db.from("refunds").select("id,amount,status,created_at").eq("order_id", id),
  );
  const payment = checkDb(
    await ctx.db
      .from("payments")
      .select("provider_status,verified_at")
      .eq("order_id", id)
      .maybeSingle(),
  );
  const confirmation = checkDb(
    await ctx.db
      .from("delivery_confirmation_codes")
      .select("expires_at,confirmed_at")
      .eq("order_id", id)
      .maybeSingle(),
  );
  const {
    guest_hash: _g,
    fee_snapshot: _f,
    authorization_url: _a,
    authorization_access_code: _ac,
    ...safe
  } = order;
  return {
    order: safe,
    receipt: await (async () => {
      const row = checkDb(
        await ctx.db.from("receipts").select("document").eq("order_id", id).maybeSingle(),
      );
      return row?.document ? receiptNumbers(row.document, order.public_reference) : null;
    })(),
    items,
    events,
    prescriptions,
    refunds,
    payment,
    can_confirm_delivery:
      !!confirmation &&
      confirmation.confirmed_at === null &&
      Date.parse(confirmation.expires_at) > Date.now() &&
      order.zone_snapshot?.fulfillment_method !== "pickup" &&
      order.fulfillment_status === "dispatched",
    can_confirm_pickup:
      !!confirmation &&
      confirmation.confirmed_at === null &&
      Date.parse(confirmation.expires_at) > Date.now() &&
      order.zone_snapshot?.fulfillment_method === "pickup" &&
      order.fulfillment_status === "processing",
    can_resume:
      (!order.payment_method || order.payment_method === "paystack") &&
      order.payment_status === "pending" &&
      !order.reservation_released &&
      Date.parse(order.reservation_expires) > Date.now() &&
      order.fulfillment_status !== "cancelled",
  };
}
export async function customerAction(ctx: Context, action: string, body: unknown) {
  const db = ctx.db;
  if (action === "confirm-delivery") {
    const input = z
      .object({
        id: z.string().uuid(),
        code: z.string().regex(/^\d{6}$/),
        request_id: z.string().uuid(),
      })
      .parse(body);
    await rate(ctx, "delivery-confirm-ip", 20, 3600);
    await rate(ctx, "delivery-confirm-order", 5, 3600, input.id);
    const trackingToken = ctx.request.headers.get("x-order-token") ?? undefined;
    await accessibleOrder(ctx, input.id, trackingToken);
    const result = checkDb(
      await db.rpc("confirm_customer_delivery", {
        p_order: input.id,
        p_code_hash: ctx.hash(`delivery-confirmation:${input.id}:${input.code}`),
        p_request: input.request_id,
      }),
    ) as { confirmed: boolean };
    if (!result.confirmed)
      throw new AppError(
        "DELIVERY_CODE_INVALID",
        "That code is incorrect or has expired. Check the email sent when your order was dispatched, or contact our pharmacy team.",
        400,
      );
    return { message: "Delivery confirmed. Thank you." };
  }
  if (action === "tracking") {
    const input = z
      .object({ email: z.string().email(), reference: z.string().min(4).max(100) })
      .parse(body);
    await rate(ctx, "tracking-ip", 10, 3600);
    await rate(ctx, "tracking", 3, 3600, input.email);
    const order = checkDb(
      await db
        .from("orders")
        .select("id,contact")
        .eq(
          /^RP-\d{6,16}$/.test(input.reference.trim()) ? "public_reference" : "reference",
          input.reference.trim(),
        )
        .ilike("contact->>email", input.email.replace(/[%_]/g, "\\$&"))
        .maybeSingle(),
    );
    if (order) {
      checkDb(
        await db.from("notification_outbox").insert({
          dedupe: `tracking:${randomBytes(16).toString("hex")}`,
          email: order.contact.email,
          subject: "Your secure order link — ReliefPoint Pharmacy",
          body: "Use the private link below to track your order and view its receipt after payment is confirmed.",
          kind: "order-link",
          order_id: order.id,
        }),
      );
    }
    return { message: "If those details match an order, we’ll email you a secure tracking link." };
  }
  if (action === "reconcile") {
    const { id } = z.object({ id: z.string().uuid() }).parse(body);
    await rate(ctx, "reconcile", 5, 60, ctx.guestHash);
    const order = await ownedOrder(ctx, id);
    return reconcile(ctx, order.reference);
  }
  const user = (await identity(ctx))!;
  if (action === "profile") {
    const input = z
      .object({ name: z.string().trim().min(2).max(100), phone: z.string().max(30) })
      .parse(body);
    checkDb(await db.from("profiles").upsert({ id: user.id, ...input }));
    return { message: "Your profile has been updated." };
  }
  if (action === "address") {
    const input = z
      .object({
        id: z.string().uuid().optional(),
        name: z.string().min(2).max(120),
        phone: z.string().min(10).max(30),
        address: z.string().min(5).max(500),
        state: z.string().min(2).max(80),
        lga: z.string().min(2).max(80),
      })
      .parse(body);
    if (input.id) {
      const existing = checkDb(
        await db.from("addresses").select("user_id").eq("id", input.id).maybeSingle(),
      );
      if (!existing || existing.user_id !== user.id)
        throw new AppError("NOT_FOUND", "This address couldn’t be found.", 404);
    }
    checkDb(await db.from("addresses").upsert({ ...input, user_id: user.id }));
    return { message: "Address saved." };
  }
  if (action === "delete-address") {
    const input = z.object({ id: z.string().uuid() }).parse(body);
    checkDb(await db.from("addresses").delete().eq("id", input.id).eq("user_id", user.id));
    return { message: "Address removed." };
  }
  if (action === "claim-orders") {
    requireDb(await db.rpc("claim_guest_orders", { p_user: user.id, p_email: user.email }));
    return { message: "Your verified guest purchases are now linked to your account." };
  }
  if (action === "shopping") {
    const input = z
      .object({
        cart: z
          .array(z.object({ id: z.string().uuid(), quantity: z.number().int().min(1).max(99) }))
          .max(100),
        wishlist: z.array(z.string().uuid()).max(200),
      })
      .parse(body);
    checkDb(
      await db
        .from("shopping_lists")
        .upsert({ user_id: user.id, ...input, updated_at: new Date().toISOString() }),
    );
    return { saved: true };
  }
  throw new AppError("NOT_FOUND", "This action isn’t available.", 404);
}
export async function customerData(ctx: Context, kind: string, params: URLSearchParams) {
  const user = (await identity(ctx))!;
  const db = ctx.db;
  if (kind === "loyalty") {
    const [entries, program, total] = await Promise.all([
      db.from("loyalty_ledger").select("id,points,reason,order_id,expires_at,created_at").eq("customer_id", user.id).order("created_at", { ascending: false }).limit(50),
      db.from("loyalty_program").select("enabled").eq("id", true).single(),
      db.rpc("customer_loyalty_balance", { p_customer: user.id }),
    ]);
    const ledger = requireDb(entries) as { points: number; expires_at: string | null }[];
    const settings = requireDb(program) as { enabled: boolean };
    return { enabled: settings.enabled, balance: Number(requireDb(total)), rows: ledger };
  }
  if (kind === "orders") {
    const page = z.coerce
      .number()
      .int()
      .min(0)
      .max(10000)
      .parse(params.get("page") ?? 0);
    const rows = requireDb(
      await db
        .from("orders")
        .select(
          "id,reference,public_reference,payment_status,fulfillment_status,prescription_status,total,created_at",
        )
        .eq("user_id", user.id)
        .in(
          "payment_status",
          params.get("view") === "pending" ? unverifiedPaymentStatuses : verifiedPaymentStatuses,
        )
        .order("created_at", { ascending: false })
        .range(page * 24, page * 24 + 24),
    );
    return { rows: rows.slice(0, 24), more: rows.length > 24 };
  }
  if (kind === "addresses")
    return {
      rows: requireDb(await db.from("addresses").select("*").eq("user_id", user.id).limit(50)),
    };
  if (kind === "shopping")
    return (
      checkDb(
        await db
          .from("shopping_lists")
          .select("cart,wishlist")
          .eq("user_id", user.id)
          .maybeSingle(),
      ) ?? { cart: [], wishlist: [] }
    );
  throw new AppError("NOT_FOUND", "This section couldn’t be found.", 404);
}
