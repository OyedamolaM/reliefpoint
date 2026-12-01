import { useState } from "react";
import { send, notifyError } from "@/lib/api";
import { formatNaira } from "@/lib/commerce";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

type Customer = { id: string; name?: string; email: string };
type AdminRow = {
  id?: string; code?: string; description?: string; active?: boolean;
  discount_type?: "percent" | "fixed"; discount_value?: number;
  minimum_subtotal?: number; usage_limit?: number | null; starts_at?: string;
  ends_at?: string | null; maximum_discount?: number | string | null;
  enabled?: boolean; earn_spend_kobo?: number; earn_points?: number;
  redeem_points?: number; redeem_value_kobo?: number; max_redeem_percent?: number;
  expiry_days?: number | null; customers?: Customer[];
};
type Props = { mode: "promotions" | "loyalty"; rows: AdminRow[]; onSaved: () => void };
const money = (value: string) => Math.round(Number(value || 0) * 100);
const inputClass = "commerce-input mt-1";
const secondaryButton = "rounded-xl border border-slate-300 bg-white px-4 py-2.5 font-bold text-brand hover:bg-slate-50";

export function AdminRewards({ mode, rows, onSaved }: Props) {
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<AdminRow | null>(null);
  const [loyaltyModal, setLoyaltyModal] = useState<"rules" | "adjust" | null>(null);

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    try {
      if (mode === "promotions") {
        if (!editing) return;
        await send("admin/promotions", {
          ...(editing.id ? { id: editing.id } : {}), code: String(form.get("code")).trim().toUpperCase(),
          description: String(form.get("description") ?? ""), discount_type: String(form.get("discount_type")),
          discount_value: String(form.get("discount_type")) === "percent" ? Math.round(Number(form.get("discount_value")) * 100) : money(String(form.get("discount_value"))),
          minimum_subtotal: money(String(form.get("minimum_subtotal"))),
          maximum_discount: form.get("maximum_discount") ? money(String(form.get("maximum_discount"))) : null,
          usage_limit: form.get("usage_limit") ? Number(form.get("usage_limit")) : null,
          starts_at: new Date(String(form.get("starts_at"))).toISOString(),
          ends_at: form.get("ends_at") ? new Date(String(form.get("ends_at"))).toISOString() : null,
          active: form.get("active") === "on",
        });
        toast.success("Promotion saved.");
        setEditing(null);
      } else {
        await send("admin/loyalty", {
          action: "settings", enabled: form.get("enabled") === "on",
          earn_spend_kobo: money(String(form.get("earn_spend"))), earn_points: Number(form.get("earn_points")),
          redeem_points: Number(form.get("redeem_points")), redeem_value_kobo: money(String(form.get("redeem_value"))),
          max_redeem_percent: Number(form.get("max_redeem_percent")),
          expiry_days: form.get("expiry_days") ? Number(form.get("expiry_days")) : null,
        });
        toast.success("Loyalty rules saved.");
        setLoyaltyModal(null);
      }
      onSaved();
    } catch (error) { notifyError(error); } finally { setBusy(false); }
  };

  const adjust = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    try {
      await send("admin/loyalty", {
        action: "adjust", customer_id: form.get("customer_id"), points: Number(form.get("points")),
        reason: form.get("reason"), request_id: crypto.randomUUID(),
      });
      toast.success("Points balance updated.");
      setLoyaltyModal(null);
      onSaved();
    } catch (error) { notifyError(error); } finally { setBusy(false); }
  };

  if (mode === "promotions") return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5">
      <div><h2 className="text-lg font-bold text-brand">Discount promotions</h2><p className="mt-1 text-sm text-slate-600">Create codes customers can enter at checkout. A promotion cannot be combined with loyalty points.</p></div>
      <button className="action-button" onClick={() => setEditing({ discount_type: "percent", discount_value: 10, starts_at: new Date().toISOString().slice(0, 16), active: true })}>Create promotion</button>
    </div>
    {rows.length ? <div className="grid gap-4 md:grid-cols-2">{rows.map((row) => <article key={row.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3"><div><h3 className="text-lg font-bold tracking-wide text-brand">{row.code}</h3><p className="mt-1 text-sm text-slate-600">{row.description || "Discount promotion"}</p></div><span className={`rounded-full px-3 py-1 text-sm font-bold ${row.active ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{row.active ? "Active" : "Paused"}</span></div>
      <p className="mt-4 font-bold">{row.discount_type === "percent" ? `${Number(row.discount_value) / 100}% off` : `${formatNaira(Number(row.discount_value) / 100)} off`}</p>
      <p className="mt-1 text-sm text-slate-500">Minimum order {formatNaira(Number(row.minimum_subtotal) / 100)} · {row.usage_limit ? `${row.usage_limit} uses maximum` : "No use limit"}</p>
      <button className={`${secondaryButton} mt-4`} onClick={() => setEditing({ ...row, discount_value: Number(row.discount_value) / 100, starts_at: new Date(row.starts_at ?? new Date().toISOString()).toISOString().slice(0, 16), ends_at: row.ends_at ? new Date(row.ends_at).toISOString().slice(0, 16) : "", minimum_subtotal: Number(row.minimum_subtotal) / 100, maximum_discount: row.maximum_discount == null ? "" : Number(row.maximum_discount) / 100 })}>Edit promotion</button>
    </article>)}</div> : <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-600">No promotions have been created yet.</p>}

    <Dialog open={editing !== null} onOpenChange={(open) => { if (!open && !busy) setEditing(null); }}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-2xl p-6 sm:p-7">
        <DialogTitle className="pr-8 text-xl font-bold text-brand">{editing?.id ? "Edit promotion" : "Create promotion"}</DialogTitle>
        <DialogDescription>Set the discount, limits and dates for this code.</DialogDescription>
        {editing && <form key={editing.id ?? "new"} onSubmit={save} className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-bold">Promotion code<input name="code" required maxLength={32} defaultValue={editing.code ?? ""} className={inputClass} /></label>
          <label className="text-sm font-bold">Discount type<select name="discount_type" defaultValue={editing.discount_type ?? "percent"} className={inputClass}><option value="percent">Percentage</option><option value="fixed">Fixed amount (NGN)</option></select></label>
          <label className="text-sm font-bold">Discount value<input name="discount_value" type="number" min="0.01" step="0.01" required defaultValue={editing.discount_value ?? 10} className={inputClass} /><small className="font-normal">Enter a percentage or amount in naira.</small></label>
          <label className="text-sm font-bold">Description<input name="description" maxLength={200} defaultValue={editing.description ?? ""} className={inputClass} /></label>
          <label className="text-sm font-bold">Minimum order (NGN)<input name="minimum_subtotal" type="number" min="0" step="0.01" defaultValue={editing.minimum_subtotal ?? 0} className={inputClass} /></label>
          <label className="text-sm font-bold">Maximum discount (NGN)<input name="maximum_discount" type="number" min="0.01" step="0.01" defaultValue={editing.maximum_discount ?? ""} className={inputClass} /></label>
          <label className="text-sm font-bold">Use limit<input name="usage_limit" type="number" min="1" defaultValue={editing.usage_limit ?? ""} className={inputClass} /></label>
          <label className="text-sm font-bold">Starts<input name="starts_at" type="datetime-local" required defaultValue={editing.starts_at ?? ""} className={inputClass} /></label>
          <label className="text-sm font-bold">Ends (optional)<input name="ends_at" type="datetime-local" defaultValue={editing.ends_at ?? ""} className={inputClass} /></label>
          <label className="flex items-center gap-2 self-end text-sm font-bold"><input name="active" type="checkbox" defaultChecked={editing.active} /> Available to customers</label>
          <div className="flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-4 sm:col-span-2"><button type="button" className={secondaryButton} onClick={() => setEditing(null)}>Cancel</button><button className="action-button" disabled={busy}>{busy ? "Saving…" : "Save promotion"}</button></div>
        </form>}
      </DialogContent>
    </Dialog>
  </div>;

  const program = rows[0] ?? {};
  const customers: Customer[] = program.customers ?? [];
  return <div className="space-y-5">
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><h2 className="text-lg font-bold text-brand">Customer loyalty</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">Choose how customers earn points on paid orders and how many points they can use for a discount.</p></div><span className={`rounded-full px-3 py-1 text-sm font-bold ${program.enabled ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{program.enabled ? "Active" : "Paused"}</span></div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl bg-slate-50 p-4"><p className="text-sm text-slate-500">Points earned</p><p className="mt-1 font-bold">{program.earn_points ?? 0} per {formatNaira(Number(program.earn_spend_kobo ?? 0) / 100)}</p></div>
        <div className="rounded-xl bg-slate-50 p-4"><p className="text-sm text-slate-500">Redemption value</p><p className="mt-1 font-bold">{program.redeem_points ?? 0} points = {formatNaira(Number(program.redeem_value_kobo ?? 0) / 100)}</p></div>
        <div className="rounded-xl bg-slate-50 p-4"><p className="text-sm text-slate-500">Maximum discount</p><p className="mt-1 font-bold">{program.max_redeem_percent ?? 0}% of order total</p></div>
      </div>
      <div className="mt-5 flex flex-wrap gap-3"><button className="action-button" onClick={() => setLoyaltyModal("rules")}>Edit loyalty rules</button><button className={secondaryButton} onClick={() => setLoyaltyModal("adjust")}>Adjust customer points</button></div>
      <p className="mt-4 text-sm text-slate-500">Refunds reverse points proportionally. {program.expiry_days ? `Points expire after ${program.expiry_days} days.` : "Points do not expire."}</p>
    </section>

    <Dialog open={loyaltyModal === "rules"} onOpenChange={(open) => { if (!open && !busy) setLoyaltyModal(null); }}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl p-6 sm:p-7">
        <DialogTitle className="pr-8 text-xl font-bold text-brand">Loyalty rules</DialogTitle>
        <DialogDescription>Decide how customers earn and use points.</DialogDescription>
        <form onSubmit={save} className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="flex items-center gap-2 text-sm font-bold sm:col-span-2"><input name="enabled" type="checkbox" defaultChecked={program.enabled} /> Loyalty programme is active</label>
          <label className="text-sm font-bold">Spend to earn (NGN)<input name="earn_spend" type="number" min="0" step="0.01" defaultValue={Number(program.earn_spend_kobo ?? 0) / 100} className={inputClass} /></label>
          <label className="text-sm font-bold">Points earned<input name="earn_points" type="number" min="0" defaultValue={program.earn_points ?? 0} className={inputClass} /></label>
          <label className="text-sm font-bold">Points needed to redeem<input name="redeem_points" type="number" min="0" defaultValue={program.redeem_points ?? 0} className={inputClass} /></label>
          <label className="text-sm font-bold">Discount value (NGN)<input name="redeem_value" type="number" min="0" step="0.01" defaultValue={Number(program.redeem_value_kobo ?? 0) / 100} className={inputClass} /></label>
          <label className="text-sm font-bold">Maximum order discount (%)<input name="max_redeem_percent" type="number" min="0" max="100" defaultValue={program.max_redeem_percent ?? 0} className={inputClass} /></label>
          <label className="text-sm font-bold">Points expire after (days)<input name="expiry_days" type="number" min="1" max="3650" defaultValue={program.expiry_days ?? ""} className={inputClass} placeholder="Never" /></label>
          <div className="flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-4 sm:col-span-2"><button type="button" className={secondaryButton} onClick={() => setLoyaltyModal(null)}>Cancel</button><button className="action-button" disabled={busy}>{busy ? "Saving…" : "Save loyalty rules"}</button></div>
        </form>
      </DialogContent>
    </Dialog>

    <Dialog open={loyaltyModal === "adjust"} onOpenChange={(open) => { if (!open && !busy) setLoyaltyModal(null); }}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl p-6 sm:p-7">
        <DialogTitle className="pr-8 text-xl font-bold text-brand">Adjust customer points</DialogTitle>
        <DialogDescription>Add a reward or correct a points balance. Use a negative number to remove points.</DialogDescription>
        <form onSubmit={adjust} className="mt-4 grid gap-4">
          <label className="text-sm font-bold">Customer<select name="customer_id" required className={inputClass}><option value="">Choose a customer</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name || customer.email} · {customer.email}</option>)}</select></label>
          <label className="text-sm font-bold">Points to add or remove<input name="points" type="number" required min="-1000000" max="1000000" className={inputClass} /></label>
          <label className="text-sm font-bold">Reason<input name="reason" required minLength={3} maxLength={250} className={inputClass} /></label>
          <div className="flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-4"><button type="button" className={secondaryButton} onClick={() => setLoyaltyModal(null)}>Cancel</button><button className="action-button" disabled={busy}>{busy ? "Applying…" : "Apply adjustment"}</button></div>
        </form>
      </DialogContent>
    </Dialog>
  </div>;
}
