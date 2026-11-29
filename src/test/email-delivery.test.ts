// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { deliveryFromEvents, emailStatusLabel, type EmailEvent } from "@/lib/email-delivery";
import type { Context } from "@/server/session";

const settings = vi.hoisted(() => ({ BREVO_API_KEY: "test-mail-key" }));
vi.mock("@/server/config", () => ({ config: () => settings }));
const email = "buyer@example.com",
  messageId = "<one@example.com>";
const event = (name: string, date = "2026-11-29T09:00:00Z"): EmailEvent => ({
  email,
  messageId,
  event: name,
  date,
});
const message = {
  id: "one",
  subject: "Payment received",
  status: "sent",
  attempts: 1,
  created_at: "2026-11-29T08:00:00Z",
  email,
  provider_message_id: messageId,
};
function context(rows: object[], eventRows: object[] = []) {
  const notificationQuery: any = {
    select: vi.fn(() => notificationQuery),
    eq: vi.fn(() => notificationQuery),
    order: vi.fn(() => notificationQuery),
    limit: vi.fn(async () => ({ data: rows, error: null })),
  };
  const eventQuery: any = {
    select: vi.fn(() => eventQuery),
    in: vi.fn(async () => ({ data: eventRows, error: null })),
  };
  return {
    db: {
      from: vi.fn((table: string) =>
        table === "delivery_events" ? eventQuery : notificationQuery,
      ),
    },
  } as unknown as Context;
}
beforeEach(() => {
  vi.resetModules();
  settings.BREVO_API_KEY = "test-mail-key";
});
afterEach(() => vi.unstubAllGlobals());

it("distinguishes waiting, sending, failed send and unconfirmed delivery", () => {
  expect(emailStatusLabel("pending")).toBe("Waiting to send");
  expect(emailStatusLabel("processing")).toBe("Sending");
  expect(emailStatusLabel("failed")).toBe("Failed to send");
  expect(emailStatusLabel("sent")).toBe("Sent — delivery not yet confirmed");
  expect(deliveryFromEvents([event("requests"), event("opened")], messageId, email).state).toBe(
    "unconfirmed",
  );
});

it("uses the latest confirmed outcome and preserves real delivery after a temporary delay", () => {
  const delivery = deliveryFromEvents(
    [
      event("soft_bounce", "2026-11-29T08:30:00Z"),
      event("delivered"),
      event("opened", "2026-11-29T10:00:00Z"),
    ],
    messageId,
    email,
  );
  expect(delivery).toEqual({ state: "delivered", at: "2026-11-29T09:00:00Z" });
  expect(emailStatusLabel("sent", delivery)).toBe("Delivered");
  expect(
    deliveryFromEvents(
      [event("hard_bounce"), event("delivered", "2026-11-29T10:00:00Z")],
      messageId,
      email,
    ).state,
  ).toBe("delivered");
});

it.each(["hard_bounce", "hardBounces", "blocked", "invalid", "invalid_email", "error"])(
  "shows delivery failed for %s",
  (name) => {
    expect(emailStatusLabel("sent", deliveryFromEvents([event(name)], messageId, email))).toBe(
      "Delivery failed",
    );
  },
);
it.each(["deferred", "soft_bounce", "softBounces"])("shows a temporary delay for %s", (name) => {
  expect(emailStatusLabel("sent", deliveryFromEvents([event(name)], messageId, email))).toBe(
    "Delivery delayed — retrying",
  );
});
it("never uses another message's or recipient's delivery, or an invalid timestamp", () => {
  expect(
    deliveryFromEvents(
      [
        { ...event("delivered"), messageId: "other" },
        { ...event("delivered"), email: "other@example.com" },
        event("delivered", "bad"),
      ],
      messageId,
      email,
    ).state,
  ).toBe("unconfirmed");
});
it("looks up one recipient once, shares reports, and returns only this order's safe delivery details", async () => {
  const fetchMock = vi.fn(async (_url: string, _options?: RequestInit) =>
    Response.json({
      events: [event("delivered"), { ...event("hard_bounce"), messageId: "unrelated" }],
    }),
  );
  vi.stubGlobal("fetch", fetchMock);
  const { orderEmailNotifications } = await import("@/server/email-delivery");
  const ctx = context([
    message,
    { ...message, id: "two", provider_message_id: "<two@example.com>" },
  ]);
  const [rows] = await Promise.all([
    orderEmailNotifications(ctx, "order"),
    orderEmailNotifications(ctx, "order"),
  ]);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  const url = new URL(fetchMock.mock.calls[0]![0]);
  expect(url.searchParams.get("email")).toBe(email);
  expect(url.searchParams.get("days")).toBe("90");
  const exactUrl = new URL(fetchMock.mock.calls[1]![0]);
  expect(exactUrl.searchParams.get("messageId")).toBe("<two@example.com>");
  expect(rows[0].delivery.state).toBe("delivered");
  expect(rows[1].delivery.state).toBe("unconfirmed");
  expect(rows[0]).not.toHaveProperty("email");
  expect(rows[0]).not.toHaveProperty("provider_message_id");
});
it("does not call Brevo for unsent messages or messages without a tracking ID", async () => {
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  const { orderEmailNotifications } = await import("@/server/email-delivery");
  await orderEmailNotifications(
    context([
      { ...message, status: "pending" },
      { ...message, provider_message_id: null },
    ]),
    "order",
  );
  expect(fetchMock).not.toHaveBeenCalled();
});
it("uses the actual delivery state as the title for older queued delivery messages", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ events: [] })));
  const { orderEmailNotifications } = await import("@/server/email-delivery");
  const rows = await orderEmailNotifications(
    context(
      [
        {
          ...message,
          kind: "delivery",
          event_id: "delivery-event",
          subject: "Delivery update — ReliefPoint Pharmacy",
          sent_html: null,
          sent_text: null,
        },
      ],
      [{ id: "delivery-event", status: "processing" }],
    ),
    "order",
  );
  expect(rows[0].subject).toBe("Preparing your order — ReliefPoint Pharmacy");
});
it.each(["offline", "denied", "malformed", "missing-key"])(
  "keeps order details usable and delivery unconfirmed when reports are %s",
  async (failure) => {
    if (failure === "missing-key") settings.BREVO_API_KEY = "";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        if (failure === "offline") throw new Error("Unavailable");
        if (failure === "denied") return new Response("", { status: 403 });
        return Response.json({ events: "invalid" });
      }),
    );
    const { orderEmailNotifications } = await import("@/server/email-delivery");
    const rows = await orderEmailNotifications(context([message]), "order");
    expect(rows[0].delivery.state).toBe("unconfirmed");
  },
);
