import { validSocialUrl } from "@/lib/contact-links";
import { randomBytes, randomInt } from "node:crypto";
import { z } from "zod";
import {
  checkoutSchema,
  postSchema,
  productSchema,
  roles,
  slugify,
  type StaffRole,
} from "@/lib/contracts";
import { AppError, checkDb, requireDb } from "./errors";
import { audit, requireStaff, rate, type Context, type Identity } from "./session";
import { assertMedia } from "./uploads";
import { invalidatePublic } from "./public-cache";
import { verifiedPaymentStatuses, unverifiedPaymentStatuses } from "@/lib/order-groups";
import { salesPeriod } from "@/lib/sales-period";
import { deliveryState } from "@/lib/nigeria";
import { addEmailDeliveryStatus } from "./email-delivery";

const permissions: Record<string, StaffRole[]> = {
  products: ["owner", "admin", "pharmacist"],
  categories: ["owner", "admin", "pharmacist"],
  inventory_batches: ["owner", "admin", "pharmacist"],
  inventory_movements: ["owner", "admin", "pharmacist"],
  orders: ["owner", "admin", "pharmacist", "fulfillment", "support"],
  prescriptions: ["owner", "admin", "pharmacist"],
  refunds: ["owner", "admin"],
  payments: ["owner", "admin"],
  shipping_zones: ["owner", "admin", "fulfillment"],
  blog_posts: ["owner", "admin", "editor", "pharmacist"],
  store_reviews: ["owner", "admin"],
  contact_messages: ["owner", "admin", "support"],
  profiles: ["owner", "admin", "support"],
  settings: ["owner", "admin"],
  staff_roles: ["owner", "admin"],
  audit_log: ["owner", "admin"],
  notification_outbox: ["owner", "admin"],
  webhook_events: ["owner", "admin"],
  promotions: ["owner", "admin"],
  loyalty: ["owner", "admin"],
  doctors: ["owner", "admin"],
  digital_resources: ["owner", "admin"],
};
export async function createAdminOrder(ctx: Context, body: unknown) {
  const actor = await requireStaff(ctx, ["owner", "admin"]);
  const input = checkoutSchema.parse(body);
  await rate(ctx, "admin-order", 10, 60, actor.id);
  // Stable on retry, scoped to this staff member, independent of their personal cart.
  const token = ctx.hash(`admin-order-link:${actor.id}:${input.request_id}`);
  const order = requireDb(
    await ctx.db.rpc("create_admin_order", {
      p_actor: actor.id,
      p_input: input,
      p_guest: ctx.hash(`admin-order:${actor.id}:${input.request_id}`),
      p_token_hash: ctx.hash(token),
    }),
  );
  return {
    order: {
      id: order.id,
      reference: order.reference,
      public_reference: order.public_reference,
      payment_status: order.payment_status,
    },
    url: `${ctx.origin}/orders/${order.id}?token=${token}`,
    expires_at: order.link_expires_at,
    total: order.total,
    message: "Saved under Pending payments. Record the payment once received.",
  };
}
export async function quoteAdminOrder(ctx: Context, body: unknown) {
  const actor = await requireStaff(ctx, ["owner", "admin"]);
  const input = checkoutSchema.parse(body);
  await rate(ctx, "admin-order-quote", 30, 60, actor.id);
  const quote = requireDb(
    await ctx.db.rpc("calculate_quote", { p_items: input.items, p_zone: input.zone_id }),
  );
  return {
    quote: { ...quote, processing: 0, total: Number(quote.subtotal) + Number(quote.delivery) },
  };
}

export async function readPrescriptionFile(ctx: Context, id: string) {
  const actor = await requireStaff(ctx, ["owner", "admin", "pharmacist"]);
  const requestId = z.string().uuid().parse(id);
  const orderFile = checkDb(
    await ctx.db.from("prescriptions").select("path,mime").eq("id", requestId).maybeSingle(),
  );
  const file =
    orderFile ??
    requireDb(
      await ctx.db.from("prescription_requests").select("path,mime").eq("id", requestId).single(),
    );
  const mime = z.enum(["application/pdf", "image/jpeg", "image/png"]).parse(file.mime);
  const download = requireDb(await ctx.db.storage.from("prescriptions").download(file.path));
  const bytes = Buffer.from(await download.arrayBuffer());
  await audit(
    ctx,
    actor.id,
    "view",
    orderFile ? "prescription" : "prescription_request",
    requestId,
  );
  ctx.headers.set("Content-Type", mime);
  ctx.headers.set(
    "Content-Disposition",
    `inline; filename="prescription.${mime === "application/pdf" ? "pdf" : mime === "image/png" ? "png" : "jpg"}"`,
  );
  ctx.headers.set("Content-Length", String(bytes.byteLength));
  ctx.headers.set("X-Content-Type-Options", "nosniff");
  ctx.headers.set("Cache-Control", "private, no-store");
  return new Response(bytes, { headers: ctx.headers });
}
export async function recordManualPayment(ctx: Context, body: unknown) {
  const actor = await requireStaff(ctx, ["owner", "admin"]);
  const input = z
    .object({
      id: z.string().uuid(),
      request_id: z.string().uuid(),
      method: z.enum(["cash", "bank_transfer", "card", "other"]).optional(),
      amount: z.number().int().positive().max(100000000000).optional(),
      reference: z.string().trim().max(120).default(""),
      payments: z
        .array(
          z.object({
            method: z.enum(["cash", "bank_transfer", "card", "other"]),
            amount: z.number().int().positive().max(100000000000),
            reference: z.string().trim().max(120).default(""),
            evidence_id: z.string().uuid().nullable().optional(),
          }),
        )
        .min(1)
        .max(10)
        .optional(),
      note: z.string().trim().max(1000).default(""),
    })
    .parse(body);
  if (!input.payments && (!input.method || !input.amount))
    throw new AppError("MANUAL_PAYMENT_INVALID", "Check the payment methods and amounts.");
  await rate(ctx, "manual-payment", 10, 60, actor.id);
  const order = requireDb(
    await ctx.db.rpc(input.payments ? "record_manual_payment_parts" : "record_manual_payment", {
      p_actor: actor.id,
      p_order: input.id,
      p_request: input.request_id,
      ...(input.payments
        ? {
            p_parts: input.payments.map((part) => ({
              ...part,
              reference: part.method === "cash" ? "" : part.reference,
            })),
          }
        : {
            p_method: input.method,
            p_amount: input.amount,
            p_reference: input.method === "cash" ? "" : input.reference,
          }),
      p_note: input.note,
    }),
  );
  return {
    status: order.payment_status,
    message:
      order.payment_status === "review"
        ? "Payment recorded. Stock needs review before dispatch."
        : "Payment recorded. The order is now confirmed.",
  };
}
function requireAdminData<T>(
  ctx: Context,
  resource: string,
  result: { data: T; error: unknown },
): NonNullable<T> {
  if (result.error) {
    const rawCode =
      typeof result.error === "object" && "code" in result.error
        ? String(result.error.code)
        : "UNKNOWN";
    const code = /^[A-Z0-9]{3,12}$/.test(rawCode) ? rawCode : "UNKNOWN";
    console.error(
      JSON.stringify({
        event: "admin_data_failure",
        requestId: ctx.headers?.get("X-Request-Id") ?? undefined,
        resource,
        code,
      }),
    );
    if (["PGRST202", "42883", "42P01", "42703"].includes(code)) {
      throw new AppError(
        "ADMIN_UPDATE_REQUIRED",
        "This section needs a database update. Please ask the website administrator to finish setup.",
        503,
      );
    }
  }
  return requireDb(result);
}
export async function adminDashboard(ctx: Context, params = new URLSearchParams()) {
  await requireStaff(ctx, ["owner", "admin"]);
  let range;
  try {
    range = salesPeriod(params);
  } catch {
    throw new AppError("INVALID_PERIOD", "Choose a valid sales period and date range.");
  }
  return requireDb(await ctx.db.rpc("admin_sales_summary", { p_from: range.from, p_to: range.to }));
}
export async function adminList(
  ctx: Context,
  resource: string,
  params: URLSearchParams,
): Promise<{ rows: Record<string, unknown>[]; more: boolean }> {
  if (!permissions[resource])
    throw new AppError("NOT_FOUND", "This section couldn’t be found.", 404);
  await requireStaff(ctx, permissions[resource]);
  const page = z.coerce
    .number()
    .int()
    .min(0)
    .max(10000)
    .parse(params.get("page") ?? 0);
  const term = (params.get("q") ?? "")
    .trim()
    .replace(/[%_\\,()]/g, "")
    .slice(0, 100);
  if (resource === "promotions") {
    const result = requireAdminData(
      ctx,
      resource,
      await ctx.db
        .from("promotion_campaigns")
        .select("*")
        .order("created_at", { ascending: false })
        .range(page * 24, page * 24 + 24),
    );
    return { rows: result.slice(0, 24), more: result.length > 24 };
  }
  if (resource === "loyalty") {
    const [program, customers] = await Promise.all([
      ctx.db.from("loyalty_program").select("*").eq("id", true).single(),
      ctx.db.rpc("admin_customer_directory", {
        p_query: term,
        p_from: null,
        p_to: null,
        p_offset: 0,
      }),
    ]);
    return {
      rows: [
        {
          ...(requireAdminData(ctx, resource, program) as Record<string, unknown>),
          customers: requireAdminData(ctx, resource, customers).rows ?? [],
        },
      ],
      more: false,
    };
  }
  if (resource === "doctors") {
    const result = requireAdminData(
      ctx,
      resource,
      await ctx.db
        .from("service_doctors")
        .select("id,name,phone,specialty,service_type,active,created_at,updated_at")
        .order("name")
        .range(page * 24, page * 24 + 24),
    );
    return { rows: result.slice(0, 24), more: result.length > 24 };
  }
  if (resource === "digital_resources") {
    const result = requireAdminData(
      ctx,
      resource,
      await ctx.db
        .from(resource)
        .select(
          "id,title,slug,description,access_mode,price_kobo,file_path,active,created_at,updated_at",
        )
        .order("created_at", { ascending: false })
        .range(page * 24, page * 24 + 24),
    );
    return { rows: result.slice(0, 24), more: result.length > 24 };
  }
  let range = { from: null as string | null, to: null as string | null };
  if (params.has("period")) {
    try {
      range = salesPeriod(params);
    } catch {
      throw new AppError("INVALID_PERIOD", "Choose a valid date range.");
    }
  }
  if (["orders", "prescriptions", "refunds"].includes(resource)) {
    return requireAdminData(
      ctx,
      resource,
      await ctx.db.rpc("admin_order_records", {
        p_resource: resource,
        p_query: term,
        p_statuses:
          resource === "orders"
            ? params.get("view") === "pending"
              ? unverifiedPaymentStatuses
              : verifiedPaymentStatuses
            : null,
        p_from: range.from,
        p_to: range.to,
        p_offset: page * 24,
      }),
    );
  }
  if (resource === "profiles") {
    return requireAdminData(
      ctx,
      resource,
      await ctx.db.rpc("admin_customer_directory", {
        p_query: term,
        p_from: range.from,
        p_to: range.to,
        p_offset: page * 24,
      }),
    );
  }
  const projection: string =
    resource === "blog_posts"
      ? "id,title,slug,summary,category,cover,status,author_name,reviewer_id,reviewed_at,published_at,updated_at"
      : resource === "products"
        ? "id,name,slug,category,subcategory_id,brand,price_kobo,image,active,in_stock,prescription,deal,storefront_order,updated_at,available"
        : resource === "notification_outbox"
          ? "id,email,subject,status,attempts,next_attempt,created_at,order_id,provider_message_id"
          : "*";
  let query = ctx.db.from(resource === "products" ? "catalog" : resource).select(projection);
  const dateColumn =
    resource === "blog_posts" || resource === "products" ? "updated_at" : "created_at";
  if (
    ![
      "categories",
      "shipping_zones",
      "settings",
      "staff_roles",
      "inventory_batches",
      "payments",
    ].includes(resource)
  ) {
    if (range.from) query = query.gte(dateColumn, range.from);
    if (range.to) query = query.lt(dateColumn, range.to);
  }
  if (resource === "products" && params.get("category"))
    query = query.eq("category", params.get("category")!);
  if (resource === "blog_posts") query = query.order("updated_at", { ascending: false });
  else if (resource === "store_reviews") query = query.order("created_at", { ascending: false });
  else if (resource === "staff_roles") query = query.order("user_id").order("role");
  else if (resource === "categories") query = query.order("navigation_order").order("name");
  else if (resource === "products") query = query.order("storefront_order").order("id");
  else if (resource !== "settings") query = query.order("id");
  if (params.get("q")) {
    if (["products", "profiles", "categories"].includes(resource))
      query = query.ilike("name", `%${term}%`);
    if (resource === "blog_posts") query = query.ilike("title", `%${term}%`);
    if (resource === "store_reviews")
      query = query.or(`customer_name.ilike.%${term}%,review_text.ilike.%${term}%`);
    if (resource === "notification_outbox" && term)
      query = query.or(`subject.ilike.%${term}%,email.ilike.%${term}%`);
  }
  if (resource === "notification_outbox") {
    const status = z.enum(["all", "waiting", "failed"]).parse(params.get("status") ?? "all");
    if (status === "waiting") query = query.in("status", ["pending", "processing"]);
    if (status === "failed") query = query.eq("status", "failed");
  }
  const pageSize = resource === "categories" ? 1000 : 24;
  const rows = requireAdminData(
    ctx,
    resource,
    await query
      .range(page * pageSize, page * pageSize + pageSize)
      .returns<Record<string, unknown>[]>(),
  );
  if (resource === "notification_outbox")
    return {
      rows: await addEmailDeliveryStatus(
        rows.slice(0, 24) as {
          email: string;
          provider_message_id?: string | null;
          status: string;
        }[],
      ),
      more: rows.length > 24,
    };
  if (resource === "categories") {
    const subcategories = rows.length
      ? requireAdminData(
          ctx,
          resource,
          await ctx.db
            .from("category_subcategories")
            .select("category_id,id,name")
            .in(
              "category_id",
              rows.map((row) => String(row["id"])),
            )
            .order("name"),
        )
      : [];
    return {
      rows: rows.slice(0, 1000).map((row) => ({
        ...row,
        subcategories: subcategories
          .filter((subcategory) => subcategory.category_id === row["id"])
          .map((subcategory) => ({ id: subcategory.id, name: subcategory.name })),
      })),
      more: rows.length > 1000,
    };
  }
  if (resource === "staff_roles") {
    const visible = rows.slice(0, 24);
    const ids = [...new Set(visible.map((row) => String(row["user_id"])))];
    if (!ids.length) return { rows: [], more: false };
    const [profileResult, users] = await Promise.all([
      ctx.db.from("profiles").select("id,name,phone").in("id", ids),
      Promise.all(
        ids.map(async (id) => {
          const { data, error } = await ctx.db.auth.admin.getUserById(id);
          if (error || !data.user)
            throw new AppError(
              "STAFF_DETAILS_UNAVAILABLE",
              "We couldn’t load staff details. Please try again.",
              503,
            );
          return {
            id,
            email: data.user.email ?? "",
            name: String(data.user.user_metadata["name"] ?? ""),
          };
        }),
      ),
    ]);
    const profiles = new Map(requireDb(profileResult).map((profile) => [profile.id, profile]));
    const accounts = new Map(users.map((user) => [user.id, user]));
    return {
      rows: visible.map((row) => {
        const id = String(row["user_id"]),
          profile = profiles.get(id),
          account = accounts.get(id);
        return {
          ...row,
          name: profile?.name || account?.name || "",
          email: account?.email || "",
          phone: profile?.phone || "",
        };
      }),
      more: rows.length > 24,
    };
  }
  // File paths are accessed only through the audited prescription-view endpoint.
  return {
    rows: rows
      .slice(0, 24)
      .map((row) =>
        resource === "prescriptions"
          ? { ...row, path: undefined }
          : resource === "webhook_events"
            ? { ...row, payload: undefined }
            : row,
      ),
    more: rows.length > 24,
  };
}

export async function inviteCustomer(ctx: Context, body: unknown) {
  return saveCustomer(ctx, body, true);
}
export async function addCustomer(ctx: Context, body: unknown) {
  return saveCustomer(ctx, body, false);
}
async function saveCustomer(ctx: Context, body: unknown, invite: boolean) {
  const actor = await requireStaff(ctx, ["owner", "admin", "support"]);
  const input = z
    .object({
      name: z.string().trim().min(2).max(100),
      email: z
        .string()
        .trim()
        .email()
        .max(180)
        .transform((value) => value.toLowerCase()),
      phone: z
        .string()
        .trim()
        .regex(/^(?:\+234|234|0)[789][01]\d{8}$/, "Enter a valid phone number."),
      address: z.string().trim().max(500).default(""),
      state: z.string().trim().max(80).default(""),
      lga: z.string().trim().max(120).default(""),
    })
    .parse(body);
  await rate(ctx, "customer-create", 30, 3600, actor.id);
  await rate(ctx, "customer-invite-email", 1, 300, input.email);
  const { data, error } = invite
    ? await ctx.db.auth.admin.inviteUserByEmail(input.email, {
        data: { name: input.name, phone: input.phone },
        redirectTo: `${ctx.origin}/api/auth/callback`,
      })
    : await ctx.db.auth.admin.createUser({
        email: input.email,
        password: randomBytes(48).toString("base64url"),
        email_confirm: false,
        user_metadata: { name: input.name, phone: input.phone },
      });
  if (error || !data.user)
    throw new AppError(
      invite ? "INVITE_FAILED" : "CUSTOMER_CREATE_FAILED",
      invite
        ? "We couldn’t send the invitation. Check whether this email already has an account, or try again later."
        : "We couldn’t add this customer. Check whether the email already has an account.",
      503,
    );
  const saved = await ctx.db
    .from("profiles")
    .upsert({ id: data.user.id, name: input.name, phone: input.phone });
  if (saved.error)
    throw new AppError(
      "INVITE_DETAILS_FAILED",
      "Customer details couldn’t be saved. Refresh the customer list before trying again.",
      503,
    );
  if (input.address) {
    const address = await ctx.db.from("addresses").insert({
      user_id: data.user.id,
      name: input.name,
      phone: input.phone,
      address: input.address,
      state: deliveryState(input.state),
      lga: input.lga,
    });
    if (address.error)
      throw new AppError(
        "INVITE_ADDRESS_FAILED",
        "The customer was added, but the address couldn’t be saved. Refresh the customer list before trying again.",
        503,
      );
  }
  await audit(
    ctx,
    actor.id,
    invite ? "customer_invited" : "customer_created",
    "profiles",
    data.user.id,
  );
  return {
    message: invite ? "Invitation sent." : "Customer added.",
    customer: {
      id: data.user.id,
      name: input.name,
      email: input.email,
      phone: input.phone,
      addresses: input.address
        ? [{ address: input.address, state: input.state, lga: input.lga }]
        : [],
    },
  };
}

export async function inviteStaff(ctx: Context, body: unknown) {
  const actor = await requireStaff(ctx, ["owner", "admin"]);
  const input = z
    .object({
      name: z.string().trim().min(2).max(100),
      email: z
        .string()
        .trim()
        .email()
        .max(180)
        .transform((value) => value.toLowerCase()),
      role: z.enum(roles),
    })
    .parse(body);
  if (input.role === "owner" && !actor.roles.includes("owner"))
    throw new AppError("OWNER_REQUIRED", "Only the owner can grant owner access.", 403);
  await rate(ctx, "staff-invite", 10, 3600, actor.id);
  await rate(ctx, "staff-invite-email", 1, 300, input.email);
  const existing = checkDb(
    await ctx.db.rpc("staff_account_by_email", { p_email: input.email }),
  ) as { id: string; verified: boolean } | null;
  if (existing && !existing.verified)
    throw new AppError(
      "EMAIL_NOT_VERIFIED",
      "This account must verify its email before staff access can be added.",
    );
  let id = existing?.id;
  if (!id) {
    const { data, error } = await ctx.db.auth.admin.inviteUserByEmail(input.email, {
      data: { name: input.name },
      redirectTo: `${ctx.origin}/api/auth/callback`,
    });
    if (error || !data.user)
      throw new AppError(
        "INVITE_FAILED",
        "We couldn’t send the staff invitation. Check the email address or try again later.",
        503,
      );
    id = data.user.id;
  }
  const granted = await ctx.db.rpc("manage_staff_role", {
    p_actor: actor.id,
    p_user: id,
    p_role: input.role,
    p_remove: false,
  });
  if (granted.error && !existing)
    throw new AppError(
      "STAFF_ACCESS_PENDING",
      "The invitation was sent, but staff access couldn’t be added. After email verification, add this person again using the same email.",
      503,
    );
  checkDb(granted);
  return {
    message: existing
      ? "Staff access added. They must verify their authenticator to use administration."
      : "Staff invitation sent. They must verify their email, set a password and set up an authenticator.",
  };
}
export async function adminRecord(ctx: Context, resource: string, id: string) {
  if (
    ![
      "products",
      "blog_posts",
      "categories",
      "shipping_zones",
      "store_reviews",
      "digital_resources",
    ].includes(resource)
  )
    throw new AppError("NOT_FOUND", "This section couldn’t be found.", 404);
  await requireStaff(ctx, permissions[resource]!);
  z.string().uuid().parse(id);
  return { row: requireDb(await ctx.db.from(resource).select("*").eq("id", id).single()) };
}
export async function adminWrite(ctx: Context, resource: string, body: unknown) {
  const allowed = permissions[resource];
  if (!allowed) throw new AppError("NOT_FOUND", "This action isn’t available.", 404);
  const actor = await requireStaff(
    ctx,
    resource === "blog_posts" ? ["owner", "admin", "editor"] : allowed,
  );
  if (resource === "digital_resources") {
    const input = z
      .object({
        id: z.string().uuid().optional(),
        title: z.string().trim().min(2).max(120),
        description: z.string().trim().max(500).default(""),
        access_mode: z.enum(["free", "paid"]),
        price_kobo: z.number().int().min(0).max(100000000),
        file_path: z.string().min(5).max(300),
        active: z.boolean().default(false),
      })
      .parse(body);
    if (
      (input.access_mode === "free" && input.price_kobo !== 0) ||
      (input.access_mode === "paid" && input.price_kobo < 100)
    )
      throw new AppError(
        "RESOURCE_PRICE_INVALID",
        "Set a price for paid resources or choose free.",
      );
    const old = input.id
      ? requireDb(await ctx.db.from(resource).select("id,file_path").eq("id", input.id).single())
      : null;
    if (!input.file_path.startsWith(`${actor.id}/`) && input.file_path !== old?.file_path)
      throw new AppError("RESOURCE_FILE_INVALID", "Upload the PDF again before saving.");
    const values = {
      title: input.title,
      slug: slugify(input.title),
      description: input.description,
      access_mode: input.access_mode,
      price_kobo: input.price_kobo,
      file_path: input.file_path,
      active: input.active,
      updated_at: new Date().toISOString(),
    };
    const saved = requireDb(
      await (
        input.id
          ? ctx.db.from(resource).update(values).eq("id", input.id)
          : ctx.db.from(resource).insert({ ...values, created_by: actor.id })
      )
        .select("id,file_path")
        .single(),
    );
    if (old && old.file_path !== saved.file_path)
      await ctx.db.storage.from("digital-resources").remove([old.file_path]);
    await audit(
      ctx,
      actor.id,
      input.id ? "digital_resource_updated" : "digital_resource_created",
      resource,
      saved.id,
    );
    invalidatePublic();
    return { saved: true, id: saved.id };
  }
  if (resource === "promotions") {
    const input = z
      .object({
        id: z.string().uuid().optional(),
        code: z
          .string()
          .trim()
          .toUpperCase()
          .regex(/^[A-Z0-9_-]{3,32}$/),
        description: z.string().max(200).default(""),
        discount_type: z.enum(["percent", "fixed"]),
        discount_value: z.number().int().positive(),
        minimum_subtotal: z.number().int().nonnegative().default(0),
        maximum_discount: z.number().int().positive().nullable().default(null),
        usage_limit: z.number().int().positive().nullable().default(null),
        starts_at: z.string().datetime(),
        ends_at: z.string().datetime().nullable().default(null),
        active: z.boolean().default(false),
      })
      .parse(body);
    if (input.discount_type === "percent" && input.discount_value > 10000)
      throw new AppError("PROMO_INVALID", "Percentage discounts must be 100% or less.");
    const { id, ...fields } = input;
    const saved = requireDb(
      await (
        id
          ? ctx.db.from("promotion_campaigns").update(fields).eq("id", id)
          : ctx.db.from("promotion_campaigns").insert({ ...fields, created_by: actor.id })
      )
        .select("id")
        .single(),
    );
    await audit(ctx, actor.id, "promotion_saved", "promotion_campaigns", saved.id);
    return { saved: true, id: saved.id };
  }
  if (resource === "doctors") {
    const input = z
      .object({
        id: z.string().uuid().optional(),
        name: z.string().trim().min(2).max(120),
        phone: z.string().trim().min(7).max(40),
        specialty: z.string().trim().min(2).max(120).default("Doctor"),
        service_type: z.enum(["doctor", "pharmacist"]).default("doctor"),
        active: z.boolean().default(true),
      })
      .parse(body);
    const values = { ...input, updated_at: new Date().toISOString() };
    const saved = requireDb(
      await (
        input.id
          ? ctx.db.from("service_doctors").update(values).eq("id", input.id)
          : ctx.db.from("service_doctors").insert(values)
      )
        .select("id")
        .single(),
    );
    await audit(
      ctx,
      actor.id,
      input.id ? "service_doctor_updated" : "service_doctor_created",
      "service_doctors",
      saved.id,
    );
    return { saved: true, id: saved.id };
  }
  if (resource === "loyalty") {
    const input = z
      .object({
        action: z.enum(["settings", "adjust"]),
        enabled: z.boolean().optional(),
        earn_spend_kobo: z.number().int().nonnegative().optional(),
        earn_points: z.number().int().nonnegative().optional(),
        redeem_points: z.number().int().nonnegative().optional(),
        redeem_value_kobo: z.number().int().nonnegative().optional(),
        max_redeem_percent: z.number().int().min(0).max(100).optional(),
        expiry_days: z.number().int().min(1).max(3650).nullable().optional(),
        customer_id: z.string().uuid().optional(),
        points: z.number().int().min(-1000000).max(1000000).optional(),
        reason: z.string().trim().max(250).optional(),
        request_id: z.string().uuid().optional(),
      })
      .parse(body);
    if (input.action === "settings") {
      const settings = z
        .object({
          enabled: z.boolean(),
          earn_spend_kobo: z.number().int().nonnegative(),
          earn_points: z.number().int().nonnegative(),
          redeem_points: z.number().int().nonnegative(),
          redeem_value_kobo: z.number().int().nonnegative(),
          max_redeem_percent: z.number().int().min(0).max(100),
          expiry_days: z.number().int().min(1).max(3650).nullable(),
        })
        .parse(input);
      checkDb(
        await ctx.db
          .from("loyalty_program")
          .upsert({ id: true, ...settings, updated_at: new Date().toISOString() }),
      );
    } else {
      if (!input.customer_id || !input.points || !input.reason || !input.request_id)
        throw new AppError(
          "LOYALTY_ADJUSTMENT_INVALID",
          "Enter a customer, a non-zero points amount, and a reason.",
        );
      checkDb(
        await ctx.db.rpc("admin_adjust_loyalty", {
          p_actor: actor.id,
          p_customer: input.customer_id,
          p_points: input.points,
          p_reason: input.reason,
          p_request: input.request_id,
        }),
      );
    }
    await audit(
      ctx,
      actor.id,
      input.action === "settings" ? "loyalty_settings_updated" : "loyalty_adjusted",
      "loyalty_program",
      input.customer_id ?? "program",
    );
    return { saved: true };
  }
  return writeAdminRecord(ctx, resource, body, actor);
}

export async function importProducts(ctx: Context, body: unknown) {
  const actor = await requireStaff(ctx, ["owner", "admin"]);
  await rate(ctx, "import", 120, 600, actor.id);
  const records = z.array(z.unknown()).min(1).max(20).parse(body);
  const outcomes = [];
  for (const [index, record] of records.entries()) {
    try {
      outcomes.push({
        row: index + 1,
        saved: await writeAdminRecord(ctx, "products", record, actor),
      });
    } catch (error) {
      outcomes.push({
        row: index + 1,
        error:
          error instanceof AppError
            ? error.message
            : "Check this product’s fields and uploaded photo.",
      });
    }
  }
  return { outcomes };
}

async function writeAdminRecord(ctx: Context, resource: string, body: unknown, actor: Identity) {
  const db = ctx.db;
  let id: string | undefined;
  if (resource === "store_reviews") {
    const input = z
      .object({
        id: z.string().uuid().optional(),
        customer_name: z.string().trim().min(2).max(100),
        rating: z.coerce.number().int().min(1).max(5),
        review_text: z.string().trim().min(10).max(1200),
        status: z.enum(["published", "hidden"]).default("hidden"),
      })
      .parse(body);
    id = input.id;
    const { id: _id, ...values } = input;
    const saved = requireDb(
      await (
        id
          ? db
              .from(resource)
              .update({ ...values, updated_at: new Date().toISOString() })
              .eq("id", id)
          : db.from(resource).insert(values)
      )
        .select("id")
        .single(),
    );
    id = saved.id;
  } else if (resource === "products" || resource === "blog_posts") {
    const input = resource === "products" ? productSchema.parse(body) : postSchema.parse(body);
    id = input.id;
    const { id: _id, ...fields } = input;
    const old = id ? requireDb(await db.from(resource).select("*").eq("id", id).single()) : null;
    const reserved = checkDb(
      await db
        .from("slug_redirects")
        .select("target_id")
        .eq("kind", resource === "products" ? "product" : "post")
        .eq("slug", input.slug)
        .maybeSingle(),
    );
    if (reserved && reserved.target_id !== id)
      throw new AppError(
        "NAME_RESERVED",
        "This page name is already in use. Choose another one.",
        409,
      );
    if (resource === "products") {
      const productInput = input as z.infer<typeof productSchema>;
      // Existing catalog photos may use external URLs. Allow them to remain
      // unchanged during edits, but require uploaded media for replacements.
      if (!old || productInput.image !== old.image) assertMedia(productInput.image);
    } else {
      assertMedia((input as z.infer<typeof postSchema>).cover);
    }
    let values: Record<string, unknown> = { ...fields, updated_at: new Date().toISOString() };
    if (resource === "products") {
      const productInput = input as z.infer<typeof productSchema>;
      checkDb(await db.from("categories").upsert({ name: input.category }, { onConflict: "name" }));
      if (productInput.subcategory_id) {
        const subcategory = requireDb(
          await db
            .from("category_subcategories")
            .select("id,category_id")
            .eq("id", productInput.subcategory_id)
            .maybeSingle(),
        );
        const parent = requireDb(
          await db.from("categories").select("name").eq("id", subcategory.category_id).single(),
        );
        if (parent.name !== input.category)
          throw new AppError(
            "SUBCATEGORY_CATEGORY_MISMATCH",
            "Choose a subcategory in this category.",
          );
      }
    }
    if (resource === "blog_posts") {
      const post = input as z.infer<typeof postSchema>;
      for (const block of post.blocks) if (block.type === "image") assertMedia(block.src);
      let reviewerName: string | null = null;
      if (post.reviewer_id) {
        const reviewer = checkDb(
          await db
            .from("staff_roles")
            .select("user_id")
            .eq("user_id", post.reviewer_id)
            .eq("role", "pharmacist")
            .maybeSingle(),
        );
        if (!reviewer)
          throw new AppError("REVIEWER_INVALID", "Choose a registered pharmacist on your staff.");
        reviewerName = requireDb(
          await db.from("profiles").select("name").eq("id", post.reviewer_id).single(),
        ).name;
      }
      const selfReviewed = post.reviewer_id === actor.id && actor.roles.includes("pharmacist");
      values = {
        ...values,
        author_id: old?.author_id ?? actor.id,
        author_name: old?.author_name ?? (actor.name || "ReliefPoint Pharmacy team"),
        reviewer_name: selfReviewed ? reviewerName : null,
        reviewed_at: selfReviewed ? new Date().toISOString() : null,
        published_at:
          post.status === "published"
            ? (old?.published_at ?? new Date().toISOString())
            : (old?.published_at ?? null),
      };
    }
    const saved = requireDb(
      await (id ? db.from(resource).update(values).eq("id", id) : db.from(resource).insert(values))
        .select("id")
        .single(),
    );
    id = saved.id;
    if (old && old.slug !== input.slug)
      checkDb(
        await db.from("slug_redirects").upsert({
          kind: resource === "products" ? "product" : "post",
          slug: old.slug,
          target_id: id,
        }),
      );
  } else if (resource === "categories") {
    await rate(ctx, "category-write", 30, 60, actor.id);
    const input = z
      .object({
        id: z.string().uuid().optional(),
        name: z.string().trim().min(2).max(80),
        icon: z
          .enum([
            "auto",
            "pill",
            "prescription",
            "wellness",
            "beauty",
            "baby",
            "devices",
            "drinks",
            "personal-care",
            "oral-care",
            "first-aid",
            "household",
            "pain-relief",
            "allergy",
            "digestive",
            "sexual-health",
            "healthy-food",
            "herbs",
            "fitness",
            "laboratory",
            "tests",
            "vaccination",
            "mental-health",
            "eye-care",
            "heart-health",
            "family-care",
            "immune-support",
            "natural-wellness",
            "healthy-grains",
            "pharmacy-care",
            "safety-care",
            "malaria",
            "respiratory",
            "topicals",
            "family-planning",
            "muscle-builders",
            "diagnostics",
            "surgicals",
            "cold-flu",
            "eye-ear",
            "multivitamins",
          ])
          .default("auto"),
        icon_image: z.string().url().or(z.literal("")).default(""),
        product_ids: z.array(z.string().uuid()).max(500).default([]),
        navigation_group: z
          .enum(["Medicines & health", "Beauty & everyday care", "Other"])
          .default("Other"),
        navigation_order: z.number().int().min(0).max(999).default(100),
        navigation_label: z.string().trim().max(80).default(""),
        top_navigation_label: z.string().trim().max(50).default(""),
        show_in_navigation: z.boolean().default(false),
        show_in_top_nav: z.boolean().default(false),
        subcategory_names: z.array(z.string().trim().min(2).max(80)).max(60).default([]),
      })
      .parse(body);
    if (input.icon_image) assertMedia(input.icon_image);
    id = requireDb(
      await db.rpc("save_category_products", {
        p_id: input.id ?? null,
        p_name: input.name,
        p_products: input.product_ids,
        p_actor: actor.id,
      }),
    );
    checkDb(
      await db
        .from("categories")
        .update({
          icon: input.icon,
          icon_image: input.icon_image,
          navigation_group: input.navigation_group,
          navigation_order: input.navigation_order,
          navigation_label: input.navigation_label,
          top_navigation_label: input.top_navigation_label,
          show_in_navigation: input.show_in_navigation || input.show_in_top_nav,
          show_in_top_nav: input.show_in_top_nav,
        })
        .eq("id", id),
    );
    checkDb(
      await db.rpc("save_category_subcategories", {
        p_category: id,
        p_names: input.subcategory_names,
        p_actor: actor.id,
      }),
    );
  } else if (resource === "shipping_zones") {
    const input = z
      .object({
        id: z.string().uuid().optional(),
        fulfillment_method: z.enum(["delivery", "pickup"]).default("delivery"),
        country: z
          .string()
          .trim()
          .min(2)
          .max(100)
          .default("Nigeria")
          .transform((country) => (country.toLowerCase() === "nigeria" ? "Nigeria" : country)),
        state: z.string().trim().min(2).max(80),
        lga: z.string().trim().min(2).max(80),
        area: z.string().trim().max(100),
        fee_kobo: z.number().int().min(0).max(10000000),
        free_over_kobo: z.number().int().min(0).nullable(),
        estimate: z.string().min(3).max(200),
        active: z.boolean(),
      })
      .parse(body);
    if (input.country.toLowerCase() === "nigeria") input.state = deliveryState(input.state);
    if (
      input.fulfillment_method === "pickup" &&
      (input.fee_kobo !== 0 || input.free_over_kobo !== null || input.area.length < 3)
    )
      throw new AppError("PICKUP_SETTINGS", "Add a pickup location and use a zero pickup fee.");
    id = requireDb(await db.from(resource).upsert(input).select("id").single()).id;
  } else if (resource === "inventory_batches") {
    const input = z
      .object({
        product_id: z.string().uuid(),
        lot: z
          .string()
          .min(1)
          .max(80)
          .default(() => `STOCK-${crypto.randomUUID()}`),
        // PostgreSQL infinity means expiry is not tracked, not a fabricated date.
        expires_on: z
          .union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal("infinity")])
          .default("infinity"),
        quantity: z.number().int().min(0).max(100000),
      })
      .parse(body);
    if (
      input.expires_on !== "infinity" &&
      input.expires_on <= new Date().toISOString().slice(0, 10)
    )
      throw new AppError("EXPIRY_INVALID", "Choose a future expiry date.");
    id = requireDb(await db.from(resource).insert(input).select("id").single()).id;
    checkDb(
      await db.from("inventory_movements").insert({
        batch_id: id,
        quantity: input.quantity,
        reason: "Opening stock",
        actor: actor.id,
      }),
    );
  } else if (resource === "settings") {
    const input = z
      .object({
        public_data: z.object({
          instagram_url: z
            .string()
            .refine(
              (v) => !v || validSocialUrl(v, "instagram.com"),
              "Enter an Instagram HTTPS link.",
            )
            .optional(),
          facebook_url: z
            .string()
            .refine((v) => !v || validSocialUrl(v, "facebook.com"), "Enter a Facebook HTTPS link.")
            .optional(),
          tiktok_url: z
            .string()
            .refine((v) => !v || validSocialUrl(v, "tiktok.com"), "Enter a TikTok HTTPS link.")
            .optional(),
          address: z.string().max(500),
          opening_hours: z.string().max(500),
          about_intro: z.string().trim().min(1).max(1000),
          founder_name: z.string().trim().min(2).max(120),
          founder_title: z.string().trim().max(160),
          founder_photo: z.string().url().or(z.literal("")).optional(),
          pharmacy_photo: z.string().url().or(z.literal("")).optional(),
          pcn_logo: z.string().url().or(z.literal("/pcn-logo.webp")).or(z.literal("")),
          acpn_logo: z.string().url().or(z.literal("/acpn-logo.jpg")).or(z.literal("")),
          psn_logo: z.string().url().or(z.literal("/psn-logo.jpg")).or(z.literal("")),
          privacy_text: z.string().max(20000),
          refund_text: z.string().max(20000),
          shipping_text: z.string().max(20000),
          terms_text: z.string().max(20000),
        }),
        checkout_enabled: z.boolean(),
        launch_approved: z.boolean(),
        refund_fee_policy: z.enum(["refund", "retain"]).nullable(),
        prescription_retention_days: z.number().int().min(1).max(3650).nullable(),
        paystack_fee_payer: z.enum(["business", "customer"]),
        fee_rate: z.literal(0),
        fee_fixed: z.literal(0),
        fee_threshold: z.literal(0),
        fee_cap: z.literal(0),
      })
      .parse(body);
    if (input.public_data.pcn_logo) assertMedia(input.public_data.pcn_logo);
    if (input.public_data.acpn_logo) assertMedia(input.public_data.acpn_logo);
    if (input.public_data.psn_logo) assertMedia(input.public_data.psn_logo);
    if (input.public_data.founder_photo) assertMedia(input.public_data.founder_photo);
    if (input.public_data.pharmacy_photo) assertMedia(input.public_data.pharmacy_photo);
    if (
      input.launch_approved &&
      (!input.public_data.address ||
        !input.public_data.opening_hours ||
        !input.public_data.pcn_logo ||
        !input.refund_fee_policy ||
        !input.prescription_retention_days ||
        !input.public_data.privacy_text ||
        !input.public_data.terms_text ||
        !input.public_data.shipping_text ||
        !input.public_data.refund_text)
    )
      throw new AppError(
        "LAUNCH_INCOMPLETE",
        "Complete the business information, policies and retention settings before approving launch.",
      );
    checkDb(await db.from(resource).update(input).eq("id", true));
  } else if (resource === "staff_roles") {
    const input = z
      .object({
        user_id: z.string().uuid(),
        role: z.enum(roles),
        remove: z.boolean().default(false),
      })
      .parse(body);
    checkDb(
      await db.rpc("manage_staff_role", {
        p_actor: actor.id,
        p_user: input.user_id,
        p_role: input.role,
        p_remove: input.remove,
      }),
    );
    id = input.user_id;
  } else if (resource === "contact_messages") {
    const input = z.object({ id: z.string().uuid(), resolved: z.boolean() }).parse(body);
    id = input.id;
    checkDb(await db.from(resource).update({ resolved: input.resolved }).eq("id", id));
  } else
    throw new AppError("ACTION_UNAVAILABLE", "Use the action on the record to make this change.");
  await audit(ctx, actor.id, "save", resource, id);
  invalidatePublic();
  return { id, message: "Changes saved." };
}
export async function adminAction(ctx: Context, action: string, body: unknown) {
  if (action === "save-about-photo") {
    const actor = await requireStaff(ctx, ["owner", "admin"]);
    const input = z
      .object({
        field: z.enum(["founder_photo", "pharmacy_photo", "pcn_logo", "acpn_logo", "psn_logo"]),
        url: z.string().url().or(z.literal("")),
      })
      .parse(body);
    await rate(ctx, "settings-photo", 30, 60, actor.id);
    if (input.url) assertMedia(input.url);

    const settings = requireDb(
      await ctx.db.from("settings").select("public_data").eq("id", true).single(),
    );
    checkDb(
      await ctx.db
        .from("settings")
        .update({
          public_data: {
            ...(settings.public_data ?? {}),
            [input.field]: input.url,
          },
        })
        .eq("id", true),
    );
    await audit(ctx, actor.id, "save", "settings", input.field);
    invalidatePublic();
    return { message: "Photo saved." };
  }
  if (action === "move-product-order") {
    const actor = await requireStaff(ctx, ["owner", "admin", "pharmacist"]);
    const input = z
      .object({ id: z.string().uuid(), direction: z.enum(["up", "down"]) })
      .parse(body);
    await rate(ctx, "product-order", 60, 60, actor.id);
    const moved = requireDb(
      await ctx.db.rpc("move_product_order", {
        p_id: input.id,
        p_direction: input.direction,
        p_actor: actor.id,
      }),
    );
    if (moved) invalidatePublic();
    return { moved: Boolean(moved), message: moved ? "Product order saved." : "" };
  }
  if (action === "reorder-categories") {
    const actor = await requireStaff(ctx, ["owner", "admin", "pharmacist"]);
    const ids = z
      .array(z.string().uuid())
      .min(1)
      .max(1000)
      .parse((body as { ids?: unknown } | null)?.ids);
    await rate(ctx, "category-write", 30, 60, actor.id);
    checkDb(await ctx.db.rpc("reorder_categories", { p_ids: ids, p_actor: actor.id }));
    invalidatePublic();
    return { message: "Category order saved." };
  }
  if (action === "delete-category") {
    const actor = await requireStaff(ctx, ["owner", "admin"]);
    const id = z
      .string()
      .uuid()
      .parse((body as { id?: unknown } | null)?.id);
    await rate(ctx, "category-write", 30, 60, actor.id);
    checkDb(await ctx.db.rpc("delete_category", { p_id: id, p_actor: actor.id }));
    invalidatePublic();
    return { message: "Category deleted." };
  }
  const input = z
    .object({
      id: z.string().uuid(),
      value: z.string().max(1000).optional(),
      note: z.string().max(1000).optional(),
      amount: z.number().int().optional(),
      courier: z.string().max(100).optional(),
      tracking_reference: z.string().max(200).optional(),
      estimated_delivery: z.string().trim().max(200).optional(),
      code: z
        .string()
        .regex(/^\d{6}$/)
        .optional(),
      request_id: z.string().uuid().optional(),
      category: z.string().trim().min(2).max(80).optional(),
    })
    .parse(body);
  const db = ctx.db;
  if (action === "approve-post-review") {
    const actor = await requireStaff(ctx, ["pharmacist"]);
    checkDb(await db.rpc("approve_post_review", { p_post: input.id, p_actor: actor.id }));
    await audit(ctx, actor.id, "approve-review", "blog_post", input.id);
    invalidatePublic();
    return { message: "Pharmacist review recorded." };
  } else if (action === "remove-category-product") {
    const actor = await requireStaff(ctx, ["owner", "admin", "pharmacist"]);
    const category = z.string().trim().min(2).max(80).parse(input.category);
    await rate(ctx, "category-write", 30, 60, actor.id);
    const removed = requireDb(
      await db
        .from("products")
        .update({ category: "", subcategory_id: null })
        .eq("id", input.id)
        .eq("category", category)
        .select("id")
        .maybeSingle(),
    );
    if (!removed)
      throw new AppError("CATEGORY_PRODUCT_MISSING", "This product is no longer in this category.");
    await audit(ctx, actor.id, "category_product_removed", "products", input.id);
    invalidatePublic();
    return { message: "Product removed from category." };
  }
  if (action === "prescription-view") {
    const actor = await requireStaff(ctx, ["owner", "admin", "pharmacist"]);
    const id = z.string().uuid().parse(input.id);
    const orderFile = checkDb(
      await db.from("prescriptions").select("path,mime").eq("id", id).maybeSingle(),
    );
    const file =
      orderFile ??
      requireDb(await db.from("prescription_requests").select("path,mime").eq("id", id).single());
    const signed = requireDb(await db.storage.from("prescriptions").createSignedUrl(file.path, 60));
    await audit(ctx, actor.id, "view", orderFile ? "prescription" : "prescription_request", id);
    return { url: signed.signedUrl, mime: file.mime };
  }
  if (action === "prescription-request-status") {
    const actor = await requireStaff(ctx, ["owner", "admin", "pharmacist"]);
    const id = z.string().uuid().parse(input.id);
    const status = z.enum(["contacted", "closed"]).parse(input.value);
    const staff_note = z
      .string()
      .trim()
      .max(1000)
      .default("")
      .parse(input.note ?? "");
    checkDb(
      await db
        .from("prescription_requests")
        .update({
          status,
          staff_note,
          reviewed_by: actor.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", id),
    );
    await audit(ctx, actor.id, `prescription_request_${status}`, "prescription_requests", id);
    return { message: "Prescription request updated." };
  }
  if (action === "prescription-review") {
    const actor = await requireStaff(ctx, ["owner", "admin", "pharmacist"]);
    const status = z.enum(["approved", "rejected", "clarification"]).parse(input.value);
    checkDb(
      await db.rpc("review_prescription", {
        p_order: input.id,
        p_status: status,
        p_note: input.note ?? "",
        p_actor: actor.id,
      }),
    );
    await audit(ctx, actor.id, status, "prescription", input.id);
  } else if (action === "delivery") {
    const actor = await requireStaff(ctx, ["owner", "admin", "fulfillment"]);
    await rate(ctx, "staff-tracking", 20, 60, actor.id);
    const status = z
      .enum(["processing", "dispatched", "delivered", "pickup_ready"])
      .parse(input.value);
    const order = requireDb(
      await db.from("orders").select("zone_snapshot").eq("id", input.id).single(),
    );
    const isPickup = order.zone_snapshot?.fulfillment_method === "pickup";
    const pickupReady = isPickup && status === "pickup_ready";
    if (status === "pickup_ready" && !isPickup)
      throw new AppError(
        "PICKUP_ONLY",
        "Ready for pickup is only available for pickup orders.",
        400,
      );
    if (status === "delivered" && isPickup)
      throw new AppError(
        "PICKUP_CODE_REQUIRED",
        "Verify the customer's pickup code at handover to mark this order collected.",
        400,
      );
    const deliveryCode =
      status === "dispatched" || pickupReady
        ? randomInt(0, 1_000_000).toString().padStart(6, "0")
        : null;
    checkDb(
      await db.rpc("update_order_tracking_with_confirmation", {
        p_order: input.id,
        p_status: status,
        p_note: input.note ?? "",
        p_courier: input.courier ?? "",
        p_tracking: input.tracking_reference ?? "",
        p_estimate: input.estimated_delivery ?? "",
        p_request: z.string().uuid().parse(input.request_id),
        p_actor: actor.id,
        p_code_hash: deliveryCode
          ? ctx.hash(`delivery-confirmation:${input.id}:${deliveryCode}`)
          : null,
        p_code: deliveryCode,
      }),
    );
    if (deliveryCode)
      checkDb(
        await db
          .from("delivery_confirmation_codes")
          .update({ code_value: deliveryCode })
          .eq("order_id", input.id)
          .is("confirmed_at", null),
      );
    return {
      message: pickupReady
        ? "Pickup code sent. Verify it with the customer at handover to mark the order collected."
        : "Tracking updated. Customer email queued.",
    };
  } else if (action === "confirm-pickup") {
    const actor = await requireStaff(ctx, ["owner", "admin", "fulfillment"]);
    await rate(ctx, "staff-pickup-confirm", 20, 60, actor.id);
    const code = z
      .string()
      .regex(/^\d{6}$/)
      .parse(input.code);
    const result = checkDb(
      await db.rpc("confirm_pickup_collection", {
        p_order: input.id,
        p_code_hash: ctx.hash(`delivery-confirmation:${input.id}:${code}`),
        p_actor: actor.id,
        p_request: z.string().uuid().parse(input.request_id),
      }),
    ) as { confirmed: boolean };
    if (!result.confirmed)
      throw new AppError(
        "PICKUP_CODE_INVALID",
        "That pickup code is incorrect or expired. Ask the customer to check their email or send a new code.",
        400,
      );
    return { message: "Code verified. Order marked collected." };
  } else if (action === "internal-note") {
    const actor = await requireStaff(ctx, [
      "owner",
      "admin",
      "pharmacist",
      "fulfillment",
      "support",
    ]);
    await rate(ctx, "staff-order-note", 20, 60, actor.id);
    checkDb(
      await db.rpc("add_order_staff_note", {
        p_order: input.id,
        p_actor: actor.id,
        p_request: z.string().uuid().parse(input.request_id),
        p_note: z.string().trim().min(1).max(1000).parse(input.note),
      }),
    );
    return { message: "Internal note saved." };
  } else if (action === "refund") {
    const actor = await requireStaff(ctx, ["owner", "admin"]);
    requireDb(
      await db.rpc("reserve_refund", {
        p_order: input.id,
        p_amount: z.number().int().positive().parse(input.amount),
        p_reason: input.note ?? "Customer refund",
        p_actor: actor.id,
        p_request: z.string().uuid().parse(input.request_id),
      }),
    );
    await audit(ctx, actor.id, "refund-request", "order", input.id);
  } else if (["cancel-order", "cancel-item", "approve-remaining"].includes(action)) {
    const actor = await requireStaff(ctx, ["owner", "admin"]);
    if (action === "cancel-order")
      checkDb(
        await db.rpc("cancel_order", {
          p_order: input.id,
          p_actor: actor.id,
          p_note: input.note ?? "Cancelled by the pharmacy",
        }),
      );
    if (action === "cancel-item")
      checkDb(
        await db.rpc("cancel_item", {
          p_order: input.id,
          p_item: z.string().uuid().parse(input.value),
          p_quantity: z.number().int().positive().parse(input.amount),
          p_actor: actor.id,
          p_note: input.note ?? "",
        }),
      );
    if (action === "approve-remaining")
      checkDb(await db.rpc("approve_remaining", { p_order: input.id, p_actor: actor.id }));
    await audit(ctx, actor.id, action, "order", input.id);
  } else if (action === "inventory-adjust") {
    const actor = await requireStaff(ctx, ["owner", "admin", "pharmacist"]);
    checkDb(
      await db.rpc("adjust_inventory", {
        p_batch: input.id,
        p_delta: z.number().int().min(-100000).max(100000).parse(input.amount),
        p_actor: actor.id,
        p_reason: input.note ?? "Stock adjustment",
      }),
    );
    await audit(ctx, actor.id, "adjust", "inventory", input.id);
  } else if (action === "archive-product") {
    const actor = await requireStaff(ctx, ["owner", "admin"]);
    const archived = requireDb(
      await db
        .from("products")
        .update({ active: false, updated_at: new Date().toISOString() })
        .eq("id", input.id)
        .select("id")
        .maybeSingle(),
    );
    if (!archived) throw new AppError("NOT_FOUND", "This product is no longer available.", 404);
    await audit(ctx, actor.id, "archive", "product", input.id);
  } else if (action === "delete-draft") {
    const actor = await requireStaff(ctx, ["owner", "admin"]);
    const product = requireDb(
      await db.from("products").select("active").eq("id", input.id).single(),
    );
    if (product.active)
      throw new AppError("ARCHIVE_REQUIRED", "Archive the product before deleting it.");
    const { error } = await db.from("products").delete().eq("id", input.id);
    if (error)
      throw new AppError(
        "PRODUCT_IN_USE",
        "This product has stock or order history. Keep it archived instead.",
      );
    await audit(ctx, actor.id, "delete", "product", input.id);
  } else if (action === "retry-mail" || action === "retry-webhook") {
    const actor = await requireStaff(ctx, ["owner", "admin"]);
    if (action === "retry-webhook")
      throw new AppError("RETRY_RECONCILIATION", "Use payment reconciliation to retry this order.");
    requireDb(
      await db
        .from("notification_outbox")
        .update({
          status: "pending",
          attempts: 0,
          locked_at: null,
          next_attempt: new Date().toISOString(),
        })
        .eq("id", input.id)
        .eq("status", "failed")
        .select("id")
        .maybeSingle(),
    );
    await audit(ctx, actor.id, "retry", "notification", input.id);
  } else throw new AppError("NOT_FOUND", "This action isn’t available.", 404);
  invalidatePublic();
  return { message: "Changes saved." };
}
