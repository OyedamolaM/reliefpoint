import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, ClipboardList, Download, FileText } from "lucide-react";
import { toast } from "sonner";
import { freeResources, type FreeResourceId } from "@/lib/free-resources";
import { ClientError, notifyError } from "@/lib/api";
import { Button } from "./ui/button";
import { api } from "@/lib/api";
import { formatNaira } from "@/lib/commerce";

type DigitalResource = { id: string; title: string; description: string; access_mode: "free" | "paid"; price_kobo: number; request_id?: string };
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";

const resourceIcons = {
  "medicine-list": ClipboardList,
  "pharmacy-visit": BookOpen,
} satisfies Record<FreeResourceId, typeof BookOpen>;

export function FreeResources() {
  const [selected, setSelected] = useState<FreeResourceId | null>(null);
  const [digitalSelected, setDigitalSelected] = useState<DigitalResource | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const resources = useQuery({ queryKey: ["public", "resources"], queryFn: () => api<{ resources: DigitalResource[] }>("resources"), staleTime: 60000, retry: false });

  const close = () => {
    setSelected(null);
    setDigitalSelected(null);
    setName("");
    setEmail("");
    setPhone("");
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected && !digitalSelected) return;
    setBusy(true);
    try {
      const response = await fetch(digitalSelected?.access_mode === "paid" ? "/api/resources/purchase" : "/api/resources/download", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(digitalSelected ? { resource_id: digitalSelected.id, request_id: digitalSelected.request_id, name, email, phone } : { resource: selected, name, email, phone }),
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new ClientError(
          payload?.error?.message ?? "We couldn’t prepare this guide. Please try again.",
          payload?.error?.code ?? "RESOURCE_DOWNLOAD_FAILED",
          response.status,
        );
      }
      if (digitalSelected?.access_mode === "paid") {
        const payment = await response.json() as { url?: string; paid?: boolean };
        if (payment.url) { window.location.assign(payment.url); return; }
        if (payment.paid) { toast.success("Payment is confirmed. Check your email for the download link."); close(); return; }
        throw new ClientError("We couldn’t open the secure payment page. Please try again.", "PAYMENT_UNAVAILABLE", 503);
      }
      const pdf = await response.blob();
      if (pdf.type !== "application/pdf")
        throw new ClientError(
          "We couldn’t prepare this guide. Please try again.",
          "INVALID_RESOURCE",
          500,
        );
      const url = URL.createObjectURL(pdf);
      const link = document.createElement("a");
      link.href = url;
      link.download = `ReliefPoint-${selected ?? digitalSelected?.title ?? "resource"}.pdf`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success(digitalSelected ? "Your PDF is downloading." : "Your guide is downloading. An email copy has been queued.");
      close();
    } catch (error) {
      notifyError(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section id="free-resources" className="retail-container free-resources" aria-labelledby="free-resources-title">
        <div className="free-resources-heading">
          <span className="eyebrow">DIGITAL RESOURCES</span>
          <h2 id="free-resources-title">Guides and ebooks</h2>
          <p>Browse practical resources from your pharmacy team.</p>
        </div>
        <div className="free-resources-grid">
          {(
            Object.entries(freeResources) as [
              FreeResourceId,
              (typeof freeResources)[FreeResourceId],
            ][]
          ).map(([id, resource]) => {
            const Icon = resourceIcons[id];
            return (
              <article className="free-resource-card" key={id}>
                <div className="free-resource-heading">
                  <span className="free-resource-icon" aria-hidden="true">
                    <Icon />
                  </span>
                  <h3>{resource.title}</h3>
                </div>
                <p>{resource.description}</p>
                <Button
                  className="free-resource-action"
                  variant="outline"
                  onClick={() => setSelected(id)}
                >
                  <Download size={16} /> Get the free guide
                </Button>
              </article>
            );
          })}
          {resources.data?.resources.map((resource) => (
            <article className="free-resource-card" key={resource.id}>
              <div className="free-resource-heading"><span className="free-resource-icon" aria-hidden="true"><FileText /></span><h3>{resource.title}</h3></div>
              {resource.description && <p>{resource.description}</p>}
              <Button className="free-resource-action" variant="outline" onClick={() => setDigitalSelected({ ...resource, request_id: crypto.randomUUID() })}>
                {resource.access_mode === "paid" ? `Buy · ${formatNaira(resource.price_kobo / 100)}` : "Get free PDF"}
              </Button>
            </article>
          ))}
        </div>
      </section>
      <Dialog open={!!selected || !!digitalSelected} onOpenChange={(open) => !open && close()}>
        <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl p-6 sm:p-7">
          <span className="free-resource-icon" aria-hidden="true">
            <FileText />
          </span>
          <DialogTitle className="mt-4 text-xl font-bold text-brand">
            {digitalSelected?.title ?? (selected ? freeResources[selected].title : "Get a free guide")}
          </DialogTitle>
          <DialogDescription className="mt-2 text-sm leading-6">
            Enter your details to {digitalSelected?.access_mode === "paid" ? "continue to secure payment" : "get the PDF"}.
          </DialogDescription>
          <form className="mt-5 space-y-4" onSubmit={submit}>
            <label className="block text-sm font-semibold">
              Full name
              <input
                className="commerce-input mt-2"
                type="text"
                autoComplete="name"
                minLength={2}
                maxLength={100}
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Your full name"
              />
            </label>
            <label className="block text-sm font-semibold">
              Email address
              <input
                className="commerce-input mt-2"
                type="email"
                autoComplete="email"
                maxLength={180}
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
              />
            </label>
            <label className="block text-sm font-semibold">
              Phone number
              <input
                className="commerce-input mt-2"
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                minLength={7}
                maxLength={30}
                required
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="080 1234 5678"
              />
            </label>
            <Button type="submit" className="h-12 w-full" disabled={busy}>
              {busy ? "Preparing…" : digitalSelected?.access_mode === "paid" ? `Continue to payment · ${formatNaira(digitalSelected.price_kobo / 100)}` : "Download PDF"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
