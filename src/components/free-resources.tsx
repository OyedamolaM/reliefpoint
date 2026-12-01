import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { BookOpen, ClipboardList, Download, FileText } from "lucide-react";
import { toast } from "sonner";
import { freeResources, type FreeResourceId } from "@/lib/free-resources";
import { ClientError, notifyError } from "@/lib/api";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";

const resourceIcons = {
  "medicine-list": ClipboardList,
  "pharmacy-visit": BookOpen,
} satisfies Record<FreeResourceId, typeof BookOpen>;

export function FreeResources() {
  const [selected, setSelected] = useState<FreeResourceId | null>(null);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);

  const close = () => {
    setSelected(null);
    setEmail("");
    setPhone("");
    setConsent(false);
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !consent) return;
    setBusy(true);
    try {
      const response = await fetch("/api/resources/download", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resource: selected, email, phone, consent }),
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new ClientError(
          payload?.error?.message ?? "We couldn’t prepare this guide. Please try again.",
          payload?.error?.code ?? "RESOURCE_DOWNLOAD_FAILED",
          response.status,
        );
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
      link.download = `ReliefPoint-${selected}.pdf`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success("Your guide is downloading. An email copy has been queued.");
      close();
    } catch (error) {
      notifyError(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section className="retail-container free-resources" aria-labelledby="free-resources-title">
        <div className="free-resources-heading">
          <span className="eyebrow">FREE, PRACTICAL GUIDES</span>
          <h2 id="free-resources-title">Resources for your wellbeing</h2>
          <p>Download useful checklists and worksheets from your pharmacy team.</p>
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
                <span className="free-resource-icon" aria-hidden="true">
                  <Icon />
                </span>
                <div>
                  <h3>{resource.title}</h3>
                  <p>{resource.description}</p>
                </div>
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
        </div>
      </section>
      <Dialog open={!!selected} onOpenChange={(open) => !open && close()}>
        <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl p-6 sm:p-7">
          <span className="free-resource-icon" aria-hidden="true">
            <FileText />
          </span>
          <DialogTitle className="mt-4 text-xl font-bold text-brand">
            {selected ? freeResources[selected].title : "Get a free guide"}
          </DialogTitle>
          <DialogDescription className="mt-2 text-sm leading-6">
            Enter your email and phone number to download the guide and receive a copy by email.
          </DialogDescription>
          <form className="mt-5 space-y-4" onSubmit={submit}>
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
            <label className="flex items-start gap-2 text-xs leading-5 text-slate-600">
              <input
                className="mt-1"
                type="checkbox"
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
                required
              />
              <span>
                Email me this guide and allow ReliefPoint to contact me about this request. This
                does not sign you up for marketing. See our{" "}
                <Link to="/privacy-policy" className="font-semibold text-brand underline">
                  privacy policy
                </Link>
                .
              </span>
            </label>
            <Button type="submit" className="h-12 w-full" disabled={busy || !consent}>
              {busy ? "Preparing your guide…" : "Download guide"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
