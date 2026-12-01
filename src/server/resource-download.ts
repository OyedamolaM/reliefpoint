import { z } from "zod";
import { freeResources, isFreeResourceId } from "@/lib/free-resources";
import { AppError, checkDb, requireDb } from "./errors";
import type { Context } from "./session";
import { rate } from "./session";
import { createFreeResourcePdf } from "./free-resources";

const requestSchema = z.object({
  resource: z.string().max(40),
  email: z.string().trim().email().max(180),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ()-]{7,30}$/),
  consent: z.literal(true),
});

export async function downloadFreeResource(ctx: Context, body: unknown) {
  const input = requestSchema.parse(body);
  if (!isFreeResourceId(input.resource))
    throw new AppError("RESOURCE_UNAVAILABLE", "Choose one of the available free guides.");
  const email = input.email.toLowerCase();
  const resource = freeResources[input.resource];
  await rate(ctx, "free-resource-download", 5, 3600, email);

  const lead = requireDb(
    await ctx.db
      .from("contact_messages")
      .insert({
        name: "Free guide request",
        email,
        message: `Requested resource: ${resource.title}\nPhone: ${input.phone}\nFollow-up consent: Customer agreed to be contacted about this resource.`,
      })
      .select("id")
      .single(),
  );

  checkDb(
    await ctx.db.from("notification_outbox").insert([
      {
        dedupe: `free-resource-lead:${lead.id}`,
        email: process.env["SUPPORT_EMAIL"] || "support@reliefpointpharmacy.com",
        subject: `Free guide requested: ${resource.title}`,
        body: `A visitor requested “${resource.title}”. Email: ${email}. Phone: ${input.phone}. They agreed to follow-up about this resource. Find the request in Administration > Enquiries.`,
      },
      {
        dedupe: `free-resource-email:${lead.id}`,
        email,
        subject: `Your free guide: ${resource.title} — ReliefPoint Pharmacy`,
        body: input.resource,
        kind: "resource",
      },
    ]),
  );

  const pdf = await createFreeResourcePdf(input.resource);
  const filename = `ReliefPoint-${input.resource}.pdf`;
  ctx.headers.set("Content-Type", "application/pdf");
  ctx.headers.set("Content-Disposition", `attachment; filename="${filename}"`);
  ctx.headers.set("Content-Length", String(pdf.byteLength));
  ctx.headers.set("X-Content-Type-Options", "nosniff");
  ctx.headers.set("Cache-Control", "private, no-store");
  return new Response(pdf, { headers: ctx.headers });
}
