import { WorkspaceModal } from "./workspace-shell";
import type { ReactNode } from "react";
import { SectionLoading } from "./section-loading";
import { invalidateOrderData, orderReadOptions, orderRefreshInterval } from "@/lib/order-updates";
import { PaymentPhotoButton } from "./payment-photo";
import { OrderReceipt } from "./order-receipt";
import { OrderTracking } from "./order-tracking";
import { TrackingEditor, InternalNoteForm } from "./order-tracking-editor";
import { receiptDate, paymentMethodLabel } from "@/lib/receipt";
import { emailStatusLabel } from "@/lib/email-delivery";
import { Truck } from "lucide-react";
import { uploadFile } from "@/lib/upload";
import { useEffect, useState, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, send, notifyError } from "@/lib/api";
import { formatNaira, type Product } from "@/lib/commerce";
import { useAccount } from "./auth-provider";
import { useCommerce } from "./commerce-provider";
import { SiteShell } from "./site-shell";
import { Field, Retry } from "./account-page";
import { ManualPaymentForm } from "./manual-payment-form";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";

export function OrderPage({ id, token }: { id: string; token?: string }) {
  return (
    <SiteShell>
      <OrderView id={id} {...(token ? { token } : {})} />
    </SiteShell>
  );
}
export function OrderView({
  id,
  token,
  admin = false,
  onUpdate,
}: {
  id: string;
  token?: string;
  admin?: boolean;
  onUpdate?: (status?: string) => void;
}) {
  const queryClient = useQueryClient();
  const account = useAccount();
  const shop = useCommerce();
  const [busy, setBusy] = useState(false);
  const [openAction, setOpenAction] = useState("");
  const [previewMail, setPreviewMail] = useState<any | null>(null);
  const refundRequest = useRef(crypto.randomUUID());
  const resumeHandled = useRef("");
  const deliveryConfirmationRequest = useRef(crypto.randomUUID());
  const [deliveryCode, setDeliveryCode] = useState("");
  const [deliveryCodeError, setDeliveryCodeError] = useState("");
  const data = useQuery({
    queryKey: ["private", "order", id, token, admin],
    queryFn: () =>
      api<any>(
        admin
          ? `admin/order?id=${id}`
          : `orders/${id}${token ? `?token=${encodeURIComponent(token)}` : ""}`,
        orderReadOptions,
      ),
    refetchInterval: orderRefreshInterval,
    refetchIntervalInBackground: false,
    retry: false,
  });
  useEffect(() => {
    if (data.error) notifyError(data.error);
  }, [data.error]);
  useEffect(() => {
    if (
      admin ||
      typeof window === "undefined" ||
      new URLSearchParams(window.location.search).get("payment") !== "not-completed" ||
      !data.data?.can_resume ||
      resumeHandled.current === id
    ) return;
    resumeHandled.current = id;
    shop.resumeCheckout(data.data.order, data.data.items);
  }, [admin, data.data, id, shop.resumeCheckout]);
  if (data.error)
    return (
      <div className="space-y-4">
        <Retry error={data.error} retry={() => void data.refetch()} />
        {!admin && (
          <button className="action-button" onClick={() => shop.openPanel("tracking")}>
            Request a fresh tracking link
          </button>
        )}
      </div>
    );
  if (!data.data) return <SectionLoading label="Loading your order" />;
  const {
    order,
    items,
    events,
    prescriptions,
    refunds,
    payment,
    can_resume,
    can_confirm_pickup,
  } = data.data;
  const pickupOrder = order.zone_snapshot.fulfillment_method === "pickup";
  const ownedSend = <T,>(path: string, body: unknown) =>
    api<T>(path, {
      method: "POST",
      headers: token ? { "X-Order-Token": token } : {},
      body: JSON.stringify(body),
    });
  const manage = account.user?.roles.some((r) => ["owner", "admin"].includes(r));
  const pharmacy = account.user?.roles.some((r) => ["owner", "admin", "pharmacist"].includes(r));
  const fulfillment = account.user?.roles.some((r) =>
    ["owner", "admin", "fulfillment"].includes(r),
  );
  const refresh = (status?: string) => {
    setOpenAction("");
    if (onUpdate) onUpdate(status);
    else void invalidateOrderData(queryClient);
  };
  const actionDialog = (title: string, content: ReactNode) => (
    <>
      <button
        type="button"
        className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition disabled:opacity-50 ${title === "Cancel order" ? "border-red-200 bg-white text-red-700 hover:bg-red-50" : "border-brand/20 bg-blue-50 text-brand hover:bg-blue-100"}`}
        disabled={busy}
        onClick={() => setOpenAction(title)}
      >
        {title === "Update order tracking" && <Truck size={16} aria-hidden="true" />}
        {title}
      </button>
      <WorkspaceModal
        open={openAction === title}
        onClose={() => {
          if (!busy) setOpenAction("");
        }}
        title={title}
        size="medium"
      >
        {content}
      </WorkspaceModal>
    </>
  );
  const action = async (name: string, input: unknown) => {
    setBusy(true);
    try {
      const result = await send<{ message: string }>(`admin/actions/${name}`, input);
      toast.success(result.message);
      refresh();
      return true;
    } catch (error) {
      notifyError(error);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const itemActions = (
    <div className="flex flex-wrap gap-2">
      {" "}
      {admin &&
        manage &&
        !["dispatched", "delivered", "cancelled"].includes(order.fulfillment_status) &&
        actionDialog(
          "Manage order items",
          <section className="space-y-4 rounded-xl border p-4">
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                const d = new FormData(e.currentTarget);
                void action("cancel-item", {
                  id,
                  value: d.get("item"),
                  amount: Number(d.get("quantity")),
                  note: d.get("note"),
                });
              }}
            >
              <label className="block text-sm">
                Item
                <select name="item" className="commerce-input mt-2">
                  {items
                    .filter((i: any) => i.quantity > i.cancelled_quantity)
                    .map((i: any) => (
                      <option key={i.id} value={i.id}>
                        {i.name} ({i.quantity - i.cancelled_quantity} remaining)
                      </option>
                    ))}
                </select>
              </label>
              <Field label="Quantity to cancel" name="quantity" type="number" min="1" required />
              <Field label="Customer-facing reason" name="note" required />
              <button className="action-button" disabled={busy}>
                Cancel selected quantity
              </button>
            </form>
            <p className="text-sm">
              Cancelled items remain on hold until the refund is processed and you approve the
              remaining items. Stock is not automatically returned to sale.
            </p>
            <div className="flex flex-wrap gap-4">
              <button
                className="underline"
                disabled={busy}
                onClick={() => void action("approve-remaining", { id })}
              >
                Approve remaining items after refund
              </button>
            </div>
          </section>,
        )}
      {admin &&
        manage &&
        !["dispatched", "delivered", "cancelled"].includes(order.fulfillment_status) &&
        actionDialog(
          "Cancel order",
          <div className="space-y-4">
            <p>Cancel this order? Paid orders also require a separate refund.</p>
            <button
              type="button"
              className="action-button"
              disabled={busy}
              onClick={() => void action("cancel-order", { id, note: "Cancelled by the pharmacy" })}
            >
              Confirm cancellation
            </button>
          </div>,
        )}
    </div>
  );
  const trackingAction = (
    <>
      {" "}
      {admin &&
        fulfillment &&
        actionDialog(
          "Update order tracking",
          <TrackingEditor
            inModal
            key={order.fulfillment_status + events.length}
            id={id}
            pickup={order.zone_snapshot.fulfillment_method === "pickup"}
            status={order.fulfillment_status}
            lastEvent={events.at(-1)}
            busy={busy}
            action={action}
          />,
        )}
    </>
  );
  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 p-5 sm:p-6">
        <div>
          <h1 className="break-words text-2xl font-bold">
            {["pending", "review"].includes(order.payment_status) ? "Payment" : "Order"}{" "}
            {order.public_reference ?? order.reference}
          </h1>
          <p className="mt-2 text-sm text-slate-500">Placed {receiptDate(order.created_at)} WAT</p>
        </div>
      </header>
      <div className="grid items-stretch gap-px bg-slate-200 lg:grid-cols-2 lg:[&>section:last-child:nth-child(odd)]:col-span-2">
        <section aria-label="Order items" className="min-w-0 bg-white p-5 sm:p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold">
              Items{" "}
              <span className="ml-1 text-sm font-normal text-slate-500">({items.length})</span>
            </h2>
            {itemActions}
          </div>
          <ul className="divide-y divide-slate-100">
            {items.map((item: any) => (
              <li key={item.id} className="flex items-start justify-between gap-4 py-4">
                <div className="min-w-0">
                  <p className="break-words font-semibold">{item.name}</p>
                  <p className="mt-1 text-sm text-slate-500">
                    {item.quantity} × {formatNaira(item.price_kobo / 100)}
                  </p>
                </div>
                <strong className="shrink-0 text-sm tabular-nums">
                  {formatNaira((item.price_kobo * item.quantity) / 100)}
                </strong>
              </li>
            ))}
          </ul>
        </section>
        <section aria-label="Payment details" className="min-w-0 space-y-5 bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Payment</h2>
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold capitalize text-brand">
              {String(order.payment_status).replaceAll("_", " ")}
            </span>
          </div>
          {(!order.payment_method || order.payment_method === "paystack") && (
            <p className="text-sm text-slate-500">
              {paymentMethodLabel(order.payment_method || "paystack")}
            </p>
          )}
          {order.payment_method && order.payment_method !== "paystack" && (
            <div className="space-y-3">
              <p className="font-semibold">
                {order.payment_method === "manual_pending"
                  ? "Manual payment"
                  : paymentMethodLabel(order.payment_method)}
              </p>
              {admin && data.data.manual_payment?.parts?.length > 0 && (
                <ul className="mt-2 space-y-1 text-sm">
                  {[...data.data.manual_payment.parts]
                    .sort((a: any, b: any) => a.position - b.position)
                    .map((part: any, index: number) => (
                      <li key={index}>
                        {paymentMethodLabel(part.method)}: {formatNaira(part.amount / 100)}
                        {part.evidence_id && manage && <PaymentPhotoButton id={part.evidence_id} />}
                        {part.method !== "cash" && part.reference
                          ? ` · Reference: ${part.reference}`
                          : ""}
                      </li>
                    ))}
                </ul>
              )}
              {admin &&
                !data.data.manual_payment?.parts?.length &&
                data.data.manual_payment?.method !== "cash" &&
                data.data.manual_payment?.reference && (
                  <p className="mt-2 text-sm">
                    Receipt / transfer reference: {data.data.manual_payment.reference}
                  </p>
                )}
              {admin &&
                manage &&
                order.payment_status === "pending" &&
                order.payment_method === "manual_pending" && (
                  <div className="mt-4">
                    {actionDialog(
                      "Record payment",
                      <ManualPaymentForm id={id} total={order.total} onSaved={refresh} />,
                    )}
                  </div>
                )}
            </div>
          )}
          {order.payment_status === "pending" &&
            (!order.payment_method || order.payment_method === "paystack") && (
              <div className="space-y-3">
                <p className="text-sm text-slate-600">
                  {["failed", "abandoned", "reversed"].includes(payment?.provider_status)
                    ? "Your payment wasn’t completed. Your checkout details are saved so you can try again."
                    : "Payment is awaiting confirmation."}
                </p>
                <button
                  className="action-button mt-3"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const result = admin
                        ? await send<{ status: string }>("admin/reconcile", {
                            reference: order.reference,
                          })
                        : await ownedSend<{ status: string }>("customer/reconcile", { id });
                      toast[result.status === "paid" ? "success" : "info"](
                        result.status === "paid"
                          ? "Your payment has been confirmed."
                          : ["failed", "abandoned", "reversed"].includes(result.status)
                            ? "That payment attempt wasn’t completed. Check your order before trying again."
                            : "We’re still checking your payment. Please don’t pay again.",
                      );
                      refresh(result.status);
                    } catch (error) {
                      notifyError(error);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  Check payment status
                </button>
                {!admin && can_resume && (
                  <button
                    className="mt-3 inline-flex min-h-10 items-center rounded-lg border border-brand/20 px-3 py-2 text-sm font-semibold text-brand hover:bg-blue-50"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const checked = await ownedSend<{ status: string }>("customer/reconcile", {
                          id,
                        });
                        if (
                          ["paid", "review", "refunded", "partially_refunded"].includes(
                            checked.status,
                          )
                        ) {
                          refresh();
                          toast.info("Your payment has an update. Please review this order.");
                          return;
                        }
                        const result = await ownedSend<{ url: string }>("payments/initialize", { id });
                        window.location.assign(result.url);
                      } catch (error) {
                        notifyError(error);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Continue secure checkout
                  </button>
                )}
              </div>
            )}

          <dl className="mt-4 space-y-2 border-t pt-4">
            {[
              ["Subtotal", order.subtotal],
              ["Delivery", order.delivery],
              ...(Number(order.processing) > 0
                ? [["Processing fee", order.processing] as [string, number]]
                : []),
              ["Total", order.total],
            ].map(([label, amount]) => (
              <div
                key={label}
                className={`flex justify-between gap-3 ${label === "Total" ? "border-t border-slate-100 pt-3 text-lg font-bold" : "text-sm"}`}
              >
                <dt>{label}</dt>
                <dd className="shrink-0 font-semibold tabular-nums">
                  {formatNaira(Number(amount) / 100)}
                </dd>
              </div>
            ))}
          </dl>
          {order.paystack_fee_payer === "customer" && order.payment_status === "pending" && (
            <p className="mt-3 text-sm text-slate-600">
              Paystack will show and add its transaction fee in the secure payment window. It is not
              included in this order total.
            </p>
          )}
          <OrderReceipt
            embedded
            document={data.data.receipt}
            id={id}
            {...(token ? { token } : {})}
            admin={admin}
          />

          {refunds.length > 0 && (
            <section>
              <h2 className="font-bold">Refunds</h2>
              {refunds.map((r: any) => (
                <p className="mt-2" key={r.id}>
                  {formatNaira(r.amount / 100)} · {r.status}
                </p>
              ))}
            </section>
          )}

          <div className="flex flex-wrap gap-2">
            {" "}
            {admin &&
              manage &&
              (!order.payment_method || order.payment_method === "paystack") &&
              ["paid", "partially_refunded"].includes(order.payment_status) &&
              actionDialog(
                "Request refund",
                <form
                  className="space-y-3 rounded-xl border p-4"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const form = e.currentTarget;
                    const d = new FormData(form);
                    const saved = await action("refund", {
                      id,
                      amount: Math.round(Number(d.get("amount")) * 100),
                      note: d.get("note"),
                      request_id: refundRequest.current,
                    });
                    if (saved) {
                      form.reset();
                      refundRequest.current = crypto.randomUUID();
                    }
                  }}
                >
                  <p className="text-sm">
                    Products and delivery: {formatNaira((order.subtotal + order.delivery) / 100)} ·
                    processing: {formatNaira(order.processing / 100)}. The approved fee policy
                    controls the maximum refundable amount.
                  </p>
                  <Field
                    label="Refund amount (₦)"
                    name="amount"
                    type="number"
                    min="0.01"
                    max={order.total / 100}
                    step="0.01"
                    required
                  />
                  <Field label="Reason" name="note" required />
                  <button className="action-button" disabled={busy}>
                    Submit refund for processing
                  </button>
                </form>,
              )}
          </div>
        </section>
        <section aria-label="Customer and delivery" className="min-w-0 bg-white p-5 sm:p-6">
          <h2 className="mb-5 text-lg font-bold">
            {order.zone_snapshot.fulfillment_method === "pickup"
              ? "Customer & pickup"
              : "Customer & delivery"}
          </h2>
          <dl className="space-y-4 text-sm">
            {[
              [order.contact.payer ? "Recipient" : "Customer", order.contact.name],
              [order.contact.payer ? "Payer email" : "Email", order.contact.email],
              [order.contact.payer ? "Recipient phone" : "Phone", order.contact.phone],
              ...(order.contact.payer
                ? [
                    ["Paid by", order.contact.payer.name],
                    ["Payer phone", order.contact.payer.phone],
                  ]
                : []),
              [
                order.zone_snapshot.fulfillment_method === "pickup"
                  ? "Pickup location"
                  : "Delivery address",
                order.zone_snapshot.fulfillment_method === "pickup"
                  ? order.zone_snapshot.area
                  : [
                      ...new Set(
                        [
                          order.contact.address,
                          order.contact.postal_code,
                          order.zone_snapshot.area,
                          order.zone_snapshot.lga,
                          order.zone_snapshot.state,
                          order.zone_snapshot.country,
                        ].filter(Boolean),
                      ),
                    ].join(", "),
              ],
              ["Delivery note", order.contact.note],
            ]
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div key={label} className="grid gap-1 sm:grid-cols-[110px_1fr]">
                  <dt className="text-slate-500">{label}</dt>
                  <dd className="min-w-0 break-words font-medium">{value}</dd>
                </div>
              ))}
          </dl>
        </section>
        <OrderTracking
          embedded
          order={order}
          events={events}
          paidAt={data.data.receipt?.paid_at ?? payment?.verified_at}
          actions={trackingAction}
        />
        {admin && data.data.active_confirmation_code && (
          <section aria-label={pickupOrder ? "Pickup code" : "Delivery confirmation code"} className="min-w-0 bg-white p-5 sm:p-6">
            <h2 className="text-lg font-bold">
              {pickupOrder ? "Pickup code" : "Delivery confirmation code"}
            </h2>
            <p className="mt-3 font-mono text-3xl font-bold tracking-[0.25em] text-brand">
              {data.data.active_confirmation_code}
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Active for up to seven days. The code is hidden after it has been confirmed.
            </p>
          </section>
        )}
        {admin && fulfillment && can_confirm_pickup && (
          <section aria-labelledby="confirm-pickup-title" className="min-w-0 bg-white p-5 sm:p-6">
            <h2 id="confirm-pickup-title" className="text-lg font-bold">
              Confirm customer pickup
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Ask the customer for the six-digit code in their email. Verify it when handing over the order.
            </p>
            <form
              className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
              onSubmit={async (event) => {
                event.preventDefault();
                setDeliveryCodeError("");
                setBusy(true);
                try {
                  const result = await send<{ message: string }>("admin/actions/confirm-pickup", {
                    id,
                    code: deliveryCode,
                    request_id: deliveryConfirmationRequest.current,
                  });
                  toast.success(result.message);
                  deliveryConfirmationRequest.current = crypto.randomUUID();
                  setDeliveryCode("");
                  refresh("delivered");
                } catch (issue) {
                  setDeliveryCodeError(notifyError(issue));
                } finally {
                  setBusy(false);
                }
              }}
            >
              <label className="block flex-1 text-sm font-semibold">
                Customer’s pickup code
                <input
                  className={`commerce-input mt-2 ${deliveryCodeError ? "border-red-500 ring-1 ring-red-500" : ""}`}
                  aria-label="Customer’s pickup code"
                  aria-invalid={!!deliveryCodeError}
                  aria-describedby={deliveryCodeError ? "delivery-code-error" : undefined}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  value={deliveryCode}
                  onChange={(inputEvent) =>
                    setDeliveryCode(inputEvent.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  required
                />
              </label>
              <button className="action-button sm:min-w-48" disabled={busy || deliveryCode.length !== 6}>
                {busy ? "Verifying…" : "Verify code and mark collected"}
              </button>
            </form>
            {deliveryCodeError && (
              <p id="delivery-code-error" role="alert" className="mt-2 text-sm font-medium text-red-700">
                {deliveryCodeError}
              </p>
            )}
          </section>
        )}
        {!admin && data.data.can_confirm_delivery && (
          <section aria-labelledby="confirm-delivery-title" className="min-w-0 bg-white p-5 sm:p-6">
            <h2 id="confirm-delivery-title" className="text-lg font-bold">
              Have you received your order?
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Enter the six-digit code we emailed when your order was dispatched.
            </p>
            <form
              className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
              onSubmit={async (event) => {
                event.preventDefault();
                setDeliveryCodeError("");
                setBusy(true);
                try {
                  const result = await ownedSend<{ message: string }>("customer/confirm-delivery", {
                    id,
                    code: deliveryCode,
                    request_id: deliveryConfirmationRequest.current,
                  });
                  toast.success(result.message);
                  deliveryConfirmationRequest.current = crypto.randomUUID();
                  setDeliveryCode("");
                  refresh("delivered");
                } catch (issue) {
                  setDeliveryCodeError(notifyError(issue));
                } finally {
                  setBusy(false);
                }
              }}
            >
              <label className="block flex-1 text-sm font-semibold">
                Delivery confirmation code
                <input
                  className={`commerce-input mt-2 ${deliveryCodeError ? "border-red-500 ring-1 ring-red-500" : ""}`}
                  aria-label="Delivery confirmation code"
                  aria-invalid={!!deliveryCodeError}
                  aria-describedby={deliveryCodeError ? "delivery-code-error" : undefined}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  value={deliveryCode}
                  onChange={(inputEvent) =>
                    setDeliveryCode(inputEvent.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  required
                />
              </label>
              <button
                className="action-button sm:min-w-48"
                disabled={busy || deliveryCode.length !== 6}
              >
                {busy ? "Checking…" : "Confirm delivery"}
              </button>
            </form>
            {deliveryCodeError && (
              <p
                id="delivery-code-error"
                role="alert"
                className="mt-2 text-sm font-medium text-red-700"
              >
                {deliveryCodeError}
              </p>
            )}
          </section>
        )}
        {order.needs_prescription && (
          <section className="min-w-0 bg-white p-5 sm:p-6">
            <h2 className="font-bold">Prescription review</h2>
            {prescriptions.map((p: any) => (
              <div className="mt-3" key={p.id}>
                <p className="text-sm">
                  Uploaded {new Date(p.created_at).toLocaleDateString("en-NG")}
                </p>
                {p.notes && <p className="mt-2 whitespace-pre-wrap">{p.notes}</p>}
                {admin && pharmacy && (
                  <button
                    className="underline"
                    onClick={() =>
                      void send<{ url: string }>("admin/actions/prescription-view", { id: p.id })
                        .then((r) => window.open(r.url, "_blank", "noopener,noreferrer"))
                        .catch(notifyError)
                    }
                  >
                    View prescription
                  </button>
                )}
              </div>
            ))}
            {!admin &&
              !["dispatched", "delivered", "cancelled"].includes(order.fulfillment_status) && (
                <label className="mt-4 block text-sm font-semibold">
                  Upload a prescription
                  <input
                    className="mt-2 block"
                    type="file"
                    accept="application/pdf,image/jpeg,image/png"
                    disabled={busy}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setBusy(true);
                      try {
                        await uploadFile("prescription", file, id, token);
                        toast.success("Your prescription was uploaded securely.");
                        refresh();
                      } catch (error) {
                        notifyError(error);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  />
                </label>
              )}
            {admin &&
              pharmacy &&
              actionDialog(
                "Review prescription",
                <form
                  className="mt-5 space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const d = new FormData(e.currentTarget);
                    void action("prescription-review", {
                      id,
                      value: d.get("value"),
                      note: d.get("note"),
                    });
                  }}
                >
                  <label className="block">
                    Review result
                    <select name="value" className="commerce-input mt-2">
                      <option value="approved">Approve</option>
                      <option value="clarification">Request clarification</option>
                      <option value="rejected">Reject — refund review required</option>
                    </select>
                  </label>
                  <Field label="Customer-facing review notes" name="note" required />
                  <button className="action-button" disabled={busy}>
                    Save review
                  </button>
                </form>,
              )}
          </section>
        )}

        {admin && (
          <section className="min-w-0 space-y-4 bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-bold">Staff notes</h2>
              {actionDialog(
                "Add internal note",
                <InternalNoteForm id={id} busy={busy} action={action} />,
              )}
            </div>
            {(data.data.staff_notes ?? []).map((note: any) => (
              <div key={note.id} className="rounded-xl bg-secondary p-3">
                <p className="whitespace-pre-wrap text-sm">{note.note}</p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {receiptDate(note.created_at)} WAT
                </p>
              </div>
            ))}
          </section>
        )}

        {admin && (
          <section className="min-w-0 space-y-3 bg-white p-5 sm:p-6">
            <h2 className="font-bold">Customer emails</h2>
            {(data.data.notifications ?? []).length === 0 && (
              <p className="text-sm text-muted-foreground">No order emails queued yet.</p>
            )}
            {(data.data.notifications ?? []).map((mail: any) => (
              <div
                key={mail.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 text-sm"
              >
                <div>
                  <p className="break-words font-semibold">{mail.subject}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {receiptDate(mail.created_at)} WAT
                  </p>
                </div>
                <div>
                  <span
                    className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${
                      mail.status === "failed" || mail.delivery?.state === "failed"
                        ? "bg-red-50 text-red-700"
                        : mail.delivery?.state === "delivered"
                          ? "bg-green-50 text-green-800"
                          : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    {emailStatusLabel(mail.status, mail.delivery)}
                  </span>
                  {mail.delivery?.at && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {receiptDate(mail.delivery.at)} WAT
                    </p>
                  )}
                  {mail.status === "sent" && (
                    <button
                      className="ml-3 font-semibold text-brand underline"
                      onClick={() => setPreviewMail(mail)}
                    >
                      View email
                    </button>
                  )}
                  {manage && mail.status === "failed" && (
                    <button
                      className="ml-3 font-semibold text-brand underline"
                      disabled={busy}
                      onClick={() => void action("retry-mail", { id: mail.id })}
                    >
                      Retry email
                    </button>
                  )}
                </div>
              </div>
            ))}
            <Dialog
              open={!!previewMail}
              onOpenChange={(open) => {
                if (!open) setPreviewMail(null);
              }}
            >
              <DialogContent className="max-h-[90dvh] w-[min(760px,calc(100%-2rem))] overflow-y-auto">
                <DialogTitle>{previewMail?.subject}</DialogTitle>
                <DialogDescription>
                  Sent to the customer on{" "}
                  {previewMail ? `${receiptDate(previewMail.created_at)} WAT` : ""}.
                </DialogDescription>
                {previewMail?.sent_html ? (
                  <iframe
                    title={`Email sent to customer: ${previewMail.subject}`}
                    srcDoc={previewMail.sent_html}
                    sandbox=""
                    className="h-[min(65dvh,620px)] w-full rounded-lg border bg-white"
                  />
                ) : (
                  <p className="rounded-xl bg-secondary p-4 text-sm text-muted-foreground">
                    A saved preview isn’t available for this older email. New emails can be viewed
                    here.
                  </p>
                )}
                {previewMail?.sent_text && (
                  <details className="rounded-lg border p-3">
                    <summary className="cursor-pointer font-semibold">Plain-text version</summary>
                    <pre className="mt-3 whitespace-pre-wrap break-words font-sans text-sm">
                      {previewMail.sent_text}
                    </pre>
                  </details>
                )}
              </DialogContent>
            </Dialog>
          </section>
        )}
      </div>
      {!admin && !token && (
        <button
          className="action-button m-5 sm:m-6"
          onClick={async () => {
            setBusy(true);
            try {
              const resolved = await send<{ products: Product[] }>("catalog/resolve", {
                ids: items.map((item: any) => item.product_id),
              });
              shop.mergeCatalog(resolved.products);
              let added = 0;
              for (const item of items) {
                const product = resolved.products.find((p) => p.id === item.product_id);
                if (product?.inStock) {
                  shop.add(product, item.quantity);
                  added++;
                }
              }
              if (!added)
                toast.info("These items aren’t currently available. Please browse the store.");
            } catch (error) {
              notifyError(error);
            } finally {
              setBusy(false);
            }
          }}
        >
          Shop these items again
        </button>
      )}
    </article>
  );
}
