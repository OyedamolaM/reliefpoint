import "@tanstack/react-start/server-only";
import { z } from "zod";
import { config } from "./config";
import { requireDb } from "./errors";
import type { Context } from "./session";
import { deliveryFromEvents, type EmailDelivery, type EmailEvent } from "@/lib/email-delivery";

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
// One recipient lookup covers that recipient's messages. Share concurrent lookups and cache for a minute.
// Never cache provider errors as delivery failures, or expose other messages in the report.
const reports = new Map<string, { expires: number; result: Promise<EmailEvent[] | null> }>();
async function fetchEvents(cacheKey: string, query: URLSearchParams): Promise<EmailEvent[] | null> {
  const key = config().BREVO_API_KEY;
  if (!key) return null;
  const cached = reports.get(cacheKey);
  if (cached && cached.expires > Date.now()) return cached.result;
  if (reports.size >= 100) reports.delete(reports.keys().next().value!);
  const result = (async () => {
    try {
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
  reports.set(cacheKey, { expires: Date.now() + 60000, result });
  return result;
}
const recipientEvents = (email: string) =>
  fetchEvents(
    `recipient:${email}`,
    new URLSearchParams({ email, days: "90", limit: "2500", sort: "desc" }),
  );
const messageEvents = (messageId: string) =>
  fetchEvents(
    `message:${messageId}`,
    new URLSearchParams({ messageId, days: "90", limit: "100", sort: "desc" }),
  );

export async function addEmailDeliveryStatus<T extends {
  email: string;
  provider_message_id?: string | null;
  status: string;
}>(messages: T[]) {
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
  return Promise.all(
    messages.map(async ({ email, provider_message_id, ...mail }: any) => {
      let delivery: EmailDelivery = { state: "unconfirmed" };
      if (mail.status === "sent" && provider_message_id) {
        delivery = deliveryFromEvents(events.get(email) ?? [], provider_message_id, email);
        if (delivery.state === "unconfirmed") {
          const exactEvents = await messageEvents(provider_message_id);
          if (exactEvents)
            delivery = deliveryFromEvents(exactEvents, provider_message_id, email);
        }
      }
      return { ...mail, delivery };
    }),
  );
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
  return addEmailDeliveryStatus(messages);
}
