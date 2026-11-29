import { Check, Package, Truck } from "lucide-react";
import type { ReactNode } from "react";
import { receiptDate, trackingLabel } from "@/lib/receipt";

export type DeliveryEvent = {
  id?: string;
  status: string;
  note: string;
  courier?: string;
  tracking_reference?: string;
  estimated_delivery?: string;
  created_at: string;
};
export function OrderTracking({
  order,
  events,
  paidAt,
  actions,
  embedded = false,
}: {
  order: {
    fulfillment_status: string;
    payment_status: string;
    needs_prescription: boolean;
    prescription_status: string;
    zone_snapshot: { estimate?: string; fulfillment_method?: "delivery" | "pickup" };
  };
  events: DeliveryEvent[];
  paidAt?: string;
  actions?: ReactNode;
  embedded?: boolean;
}) {
  const paid = ["paid", "partially_refunded", "refunded"].includes(order.payment_status);
  const current = order.fulfillment_status;
  const pickup = order.zone_snapshot.fulfillment_method === "pickup";
  const stages = pickup ? ["processing", "delivered"] : ["processing", "dispatched", "delivered"];
  const label = (status: string) =>
    pickup && status === "delivered" ? "Collected" : trackingLabel(status);
  const steps = [
    { label: "Payment confirmed", done: paid, date: paidAt, updates: [] as DeliveryEvent[] },
    ...(order.needs_prescription
      ? [
          {
            label: "Pharmacist review",
            done: order.prescription_status === "approved",
            date: undefined,
            updates: [] as DeliveryEvent[],
          },
        ]
      : []),
    ...stages.map((status, index) => ({
      label: label(status),
      done: events.some((event) => event.status === status) || stages.indexOf(current) >= index,
      date: events.find((event) => event.status === status)?.created_at,
      updates: events.filter((event) => event.status === status),
    })),
  ];
  const active = stages.includes(current)
    ? steps.length - stages.length + stages.indexOf(current)
    : steps.findIndex((step) => !step.done);
  const estimate =
    [...events].reverse().find((event) => event.estimated_delivery)?.estimated_delivery ??
    order.zone_snapshot.estimate;
  const otherUpdates = events.filter((event) => !stages.includes(event.status));
  return (
    <section
      className={
        embedded ? "min-w-0 bg-white p-5 sm:p-6" : "rounded-2xl border bg-white p-5 sm:p-6"
      }
      aria-label="Order tracking"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Truck className="size-6 text-brand" />
          <h2 className="text-lg font-bold">Track your order</h2>
        </div>
        {actions}
      </div>
      {!stages.includes(current) && (
        <p className="mb-4 rounded-xl bg-secondary p-3 text-sm font-semibold">
          {label(current)}
          {current === "prescription_review" && " — awaiting pharmacist approval"}
        </p>
      )}
      {estimate && current !== "delivered" && current !== "cancelled" && (
        <p className="mb-5 text-sm">
          {pickup ? "Estimated collection time:" : "Estimated delivery time:"}{" "}
          <strong>{estimate}</strong>
        </p>
      )}
      <ol className="space-y-5">
        {steps.map((step, index) => (
          <li
            key={step.label}
            aria-current={index === active ? "step" : undefined}
            className="flex gap-3"
          >
            <span
              className={`flex size-7 shrink-0 items-center justify-center rounded-full ${step.done ? "bg-brand text-white" : "border border-slate-300 text-slate-500"}`}
            >
              {step.done ? <Check className="size-4" /> : <Package className="size-3" />}
            </span>
            <div>
              <p className={`text-sm ${step.done ? "font-semibold" : "text-muted-foreground"}`}>
                {step.label}
              </p>
              {step.date && (
                <p className="mt-1 text-xs text-muted-foreground">{receiptDate(step.date)} WAT</p>
              )}
              {step.updates.map((event, updateIndex) => (
                <div
                  key={event.id ?? updateIndex}
                  className="mt-2 space-y-1 text-sm text-slate-600"
                >
                  {updateIndex > 0 && (
                    <p className="text-xs text-slate-500">{receiptDate(event.created_at)} WAT</p>
                  )}
                  {event.note &&
                    event.note.trim().toLowerCase() !== label(event.status).toLowerCase() && (
                      <p className="whitespace-pre-wrap">{event.note}</p>
                    )}
                  {event.estimated_delivery && event.estimated_delivery !== estimate && (
                    <p>
                      {pickup ? "Previous collection estimate:" : "Previous delivery estimate:"}{" "}
                      {event.estimated_delivery}
                    </p>
                  )}
                  {event.courier && <p>Courier: {event.courier}</p>}
                  {event.tracking_reference && (
                    <p className="break-all">Tracking reference: {event.tracking_reference}</p>
                  )}
                </div>
              ))}
            </div>
          </li>
        ))}
      </ol>
      {otherUpdates.length > 0 && (
        <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
          <h3 className="text-sm font-semibold">Order changes</h3>
          {otherUpdates.map((event, index) => (
            <div key={event.id ?? index} className="space-y-1 text-sm">
              {event.status !== current && <p className="font-medium">{label(event.status)}</p>}
              <p className="text-xs text-slate-500">{receiptDate(event.created_at)} WAT</p>
              {event.note && <p className="whitespace-pre-wrap text-slate-600">{event.note}</p>}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
