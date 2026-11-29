export type EmailDelivery = {
  state: "delivered" | "delayed" | "failed" | "unconfirmed";
  at?: string;
};

export type EmailEvent = {
  email: string;
  messageId: string;
  event: string;
  date: string;
};

// Delivery is separate from our worker's send status. A successful API call is not delivery.
export function deliveryFromEvents(
  events: EmailEvent[],
  messageId: string,
  email: string,
): EmailDelivery {
  const outcomes = events
    .filter(
      (event) =>
        event.messageId === messageId &&
        event.email.toLowerCase() === email.toLowerCase() &&
        Number.isFinite(Date.parse(event.date)),
    )
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  for (const event of outcomes) {
    const name = event.event.toLowerCase().replace(/[_-]/g, "");
    if (name === "delivered") return { state: "delivered", at: event.date };
    if (["hardbounce", "hardbounces", "blocked", "invalid", "invalidemail", "error"].includes(name))
      return { state: "failed", at: event.date };
    // Temporary failures can be followed by a confirmed delivery; keep looking for that outcome.
  }
  const delayed = outcomes.find((event) =>
    ["softbounce", "softbounces", "deferred"].includes(
      event.event.toLowerCase().replace(/[_-]/g, ""),
    ),
  );
  return delayed ? { state: "delayed", at: delayed.date } : { state: "unconfirmed" };
}

export function emailStatusLabel(sendStatus: string, delivery?: EmailDelivery): string {
  if (sendStatus === "failed") return "Failed to send";
  if (sendStatus === "pending") return "Waiting to send";
  if (sendStatus === "processing") return "Sending";
  if (sendStatus !== "sent") return "Status unavailable";
  if (delivery?.state === "delivered") return "Delivered";
  if (delivery?.state === "failed") return "Delivery failed";
  if (delivery?.state === "delayed") return "Delivery delayed — retrying";
  return "Sent — delivery not yet confirmed";
}
