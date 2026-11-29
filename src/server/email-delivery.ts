import "@tanstack/react-start/server-only";
import { z } from "zod";
import { config } from "./config";
import { requireDb } from "./errors";
import type { Context } from "./session";
import { deliveryFromEvents, type EmailEvent } from "@/lib/email-delivery";

const reportSchema = z.object({
  events: z
    .array(
      z.object({
        email: z.string(),
        messageId: z.string(),
        event: z.string(),
        date: z.string(),
      }),
    )
    .default([]),
});
// One recipient lookup covers an order's messages. Share concurrent lookups and cache for a minute.
// Never cache provider errors as delivery failures, or expose other messages in the report.
const reports = new Map<string, { expires: number; result: Promise<EmailEvent[] | null> }>();
async function recipientEvents(email: string): Promise<EmailEvent[] | null> {
  const key = config().BREVO_API_KEY;
  if (!key) return null;
  const cached = reports.get(email);
  if (cached && cached.expires > Date.now()) return cached.result;
  if (reports.size >= 100) reports.delete(reports.keys().next().value!);
  const result = (async () => {
    try {
      const query = new URLSearchParams({ email, days: "90", limit: "1000", sort: "desc" });
      const response = await fetch(`https://api.brevo.com/v3/smtp/statistics/events?${query}`, {
        headers: { "api-key": key },
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) return null;
      return reportSchema.parse(await response.json()).events;
    } catch {
      return null;
    }
  })();
  reports.set(email, { expires: Date.now() + 60000, result });
  return result;
}

export async function orderEmailNotifications(ctx: Context, orderId: string) {
  const messages = requireDb(
    await ctx.db
      .from("notification_outbox")
      .select("id,subject,status,attempts,created_at,email,provider_message_id")
      .eq("order_id", orderId)
      .order("created_at", { ascending: false })
      .limit(30),
  );
  const recipients = [
    ...new Set<string>(
      messages
        .filter((mail: any) => mail.status === "sent" && mail.provider_message_id)
        .map((mail: any) => mail.email),
    ),
  ];
  const events = new Map(
    await Promise.all(
      recipients.map(async (email) => [email, await recipientEvents(email)] as const),
    ),
  );
  return messages.map(({ email, provider_message_id, ...mail }: any) => ({
    ...mail,
    delivery:
      mail.status === "sent" && provider_message_id
        ? deliveryFromEvents(events.get(email) ?? [], provider_message_id, email)
        : { state: "unconfirmed" },
  }));
}
