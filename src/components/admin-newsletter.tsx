import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Mail, Send } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { api, notifyError, send } from "@/lib/api";
import { receiptDate } from "@/lib/receipt";
import { SectionLoading } from "./section-loading";
import { WorkspaceModal } from "./workspace-shell";

type Campaigns = {
  counts: { subscribed: number; pending: number; unsubscribed: number };
  subscribers: { name: string | null; email: string; confirmed_at: string | null }[];
  subscriberPage: number;
  campaigns: { id: string; subject: string; recipient_count: number; created_at: string }[];
};
type NewsletterDraft = { subject: string; body: string; ctaLabel: string; ctaUrl: string };

export function AdminNewsletter({ userId }: { userId: string }) {
  const client = useQueryClient();
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [ctaLabel, setCtaLabel] = useState("");
  const [ctaUrl, setCtaUrl] = useState("");
  const [draftReadyKey, setDraftReadyKey] = useState("");
  const [compose, setCompose] = useState(false);
  const [campaignId, setCampaignId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [pendingHelpOpen, setPendingHelpOpen] = useState(false);
  const [subscriberPage, setSubscriberPage] = useState(0);
  const draftKey = `reliefpoint-admin-newsletter:${userId}`;

  useEffect(() => {
    setDraftReadyKey("");
    try {
      const saved = localStorage.getItem(draftKey);
      const draft: Partial<NewsletterDraft> = saved ? JSON.parse(saved) : {};
      setSubject(typeof draft.subject === "string" ? draft.subject : "");
      setBody(typeof draft.body === "string" ? draft.body : "");
      setCtaLabel(typeof draft.ctaLabel === "string" ? draft.ctaLabel : "");
      setCtaUrl(typeof draft.ctaUrl === "string" ? draft.ctaUrl : "");
    } catch {
      setSubject("");
      setBody("");
      setCtaLabel("");
      setCtaUrl("");
    }
    setDraftReadyKey(draftKey);
  }, [draftKey]);

  useEffect(() => {
    if (draftReadyKey !== draftKey) return;
    try {
      const draft = { subject, body, ctaLabel, ctaUrl };
      if (!Object.values(draft).some((value) => value.trim())) localStorage.removeItem(draftKey);
      else localStorage.setItem(draftKey, JSON.stringify(draft));
    } catch {
      /* Optional draft storage stays quiet. */
    }
  }, [body, ctaLabel, ctaUrl, draftKey, draftReadyKey, subject]);

  const data = useQuery({
    queryKey: ["private", "admin-newsletter", userId, subscriberPage],
    queryFn: () => api<Campaigns>(`admin/newsletter?page=${subscriberPage}`),
    staleTime: 30000,
    retry: false,
  });
  const queue = useMutation({
    mutationFn: () =>
      send<{ queued: number; message: string }>("admin/newsletter/send", {
        id: campaignId,
        subject,
        body,
        ctaLabel: ctaLabel.trim() || undefined,
        ctaUrl: ctaUrl.trim() || undefined,
      }),
    onSuccess: (result) => {
      setConfirm(false);
      setCompose(false);
      setSubject("");
      setBody("");
      setCtaLabel("");
      setCtaUrl("");
      setCampaignId(null);
      toast.success(result.message);
      void client.invalidateQueries({ queryKey: ["private", "admin-newsletter", userId] });
    },
    onError: notifyError,
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const url = ctaUrl.trim();
    const localPath = url.startsWith("/") && !url.startsWith("//");
    let secureUrl = false;
    try {
      secureUrl = new URL(url).protocol === "https:";
    } catch {
      /* Site-relative links are supported too. */
    }
    if (Boolean(ctaLabel.trim()) !== Boolean(url) || (url && !localPath && !secureUrl)) {
      toast.error("Enter both a button label and a valid site link or HTTPS URL.");
      return;
    }
    setCampaignId((current) => current ?? crypto.randomUUID());
    setCompose(false);
    setConfirm(true);
  };

  return (
    <div className="space-y-6">
      {data.isPending ? (
        <SectionLoading label="Loading newsletter subscribers" compact />
      ) : data.isError ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm">
          Newsletter information couldn’t load. Refresh the page and try again.
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Confirmed subscribers" value={data.data.counts.subscribed} />
            <button type="button" onClick={() => setPendingHelpOpen(true)} className="text-left">
              <Stat label="Pending email confirmation" value={data.data.counts.pending} />
            </button>
            <Stat label="Unsubscribed" value={data.data.counts.unsubscribed} />
          </div>

          <section
            className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"
            aria-labelledby="newsletter-subscribers-title"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 id="newsletter-subscribers-title" className="text-lg font-bold">
                  Confirmed subscribers
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  {data.data.counts.subscribed} email addresses have confirmed their subscription.
                </p>
              </div>
              {data.data.counts.subscribed > 100 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="rounded-lg border p-2 disabled:opacity-40"
                    aria-label="Previous subscribers"
                    disabled={subscriberPage === 0}
                    onClick={() => setSubscriberPage((page) => Math.max(0, page - 1))}
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <span className="text-sm text-slate-600">
                    Page {subscriberPage + 1} of {Math.ceil(data.data.counts.subscribed / 100)}
                  </span>
                  <button
                    type="button"
                    className="rounded-lg border p-2 disabled:opacity-40"
                    aria-label="Next subscribers"
                    disabled={(subscriberPage + 1) * 100 >= data.data.counts.subscribed}
                    onClick={() => setSubscriberPage((page) => page + 1)}
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              )}
            </div>
            {data.data.subscribers.length ? (
              <ul className="mt-4 max-h-96 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-100">
                {data.data.subscribers.map((subscriber) => (
                  <li
                    key={subscriber.email}
                    className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold">{subscriber.name || "Name not provided"}</p>
                      <a className="break-all font-medium text-brand hover:underline" href={`mailto:${subscriber.email}`}>
                        {subscriber.email}
                      </a>
                    </div>
                    {subscriber.confirmed_at && (
                      <time dateTime={subscriber.confirmed_at} className="text-slate-500">
                        Confirmed {receiptDate(subscriber.confirmed_at)} WAT
                      </time>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                No confirmed subscribers yet.
              </p>
            )}
          </section>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
            <button
              type="button"
              onClick={() => setCompose(true)}
              className="action-button inline-flex min-h-11 items-center justify-center gap-2"
            >
              <Send className="size-4" aria-hidden="true" />
              Write a newsletter
            </button>
          </div>

          <section
            className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"
            aria-labelledby="campaign-history-title"
          >
            <h3 id="campaign-history-title" className="text-lg font-bold">
              Recent campaigns
            </h3>
            {data.data.campaigns.length > 0 && (
              <ul className="mt-4 divide-y divide-slate-100">
                {data.data.campaigns.map((campaign) => (
                  <li
                    key={campaign.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="rounded-lg bg-blue-50 p-2 text-brand">
                        <Mail size={18} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="break-words font-semibold">{campaign.subject}</p>
                        <time
                          dateTime={campaign.created_at}
                          className="mt-1 block text-sm text-slate-500"
                        >
                          {receiptDate(campaign.created_at)} WAT
                        </time>
                      </div>
                    </div>
                    <span className="rounded-full bg-green-50 px-3 py-1 text-sm font-semibold text-green-800">
                      Queued for {campaign.recipient_count}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      <WorkspaceModal open={compose} onClose={() => setCompose(false)} title="Write a newsletter">
        <form onSubmit={submit} className="mt-5 space-y-5">
          <label className="block space-y-2 text-sm font-semibold">
            <span>Email subject</span>
            <input
              className="commerce-input w-full"
              value={subject}
              onChange={(event) => {
                setCampaignId(null);
                setSubject(event.target.value);
              }}
              minLength={5}
              maxLength={160}
              required
            />
          </label>
          <label className="block space-y-2 text-sm font-semibold">
            <span>Message</span>
            <textarea
              className="commerce-input min-h-48 w-full resize-y py-3"
              value={body}
              onChange={(event) => {
                setCampaignId(null);
                setBody(event.target.value);
              }}
              minLength={10}
              maxLength={5000}
              required
            />
          </label>
          <label className="block space-y-2 text-sm font-semibold">
            <span>Button label (optional)</span>
            <input
              className="commerce-input w-full"
              value={ctaLabel}
              onChange={(event) => {
                setCampaignId(null);
                setCtaLabel(event.target.value);
              }}
              maxLength={40}
            />
          </label>
          <label className="block space-y-2 text-sm font-semibold">
            <span>Button link (optional)</span>
            <input
              className="commerce-input w-full"
              value={ctaUrl}
              onChange={(event) => {
                setCampaignId(null);
                setCtaUrl(event.target.value);
              }}
              maxLength={1000}
              placeholder="/shop or https://…"
            />
          </label>
          <div className="flex flex-wrap justify-end gap-3">
            <button
              type="button"
              onClick={() => setCompose(false)}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 font-bold text-slate-700"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={!data.data?.counts.subscribed || queue.isPending}
              className="action-button inline-flex min-h-11 items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="size-4" aria-hidden="true" />
              Review and queue
            </button>
          </div>
        </form>
      </WorkspaceModal>

      <WorkspaceModal
        open={pendingHelpOpen}
        onClose={() => setPendingHelpOpen(false)}
        title="Pending email confirmation"
        description="People who signed up but have not clicked the confirmation email. They are not included in campaigns yet."
        size="compact"
      >
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setPendingHelpOpen(false)}
            className="action-button inline-flex min-h-10 items-center justify-center"
          >
            Close
          </button>
        </div>
      </WorkspaceModal>

      <WorkspaceModal
        open={confirm}
        onClose={() => {
          if (!queue.isPending) {
            setConfirm(false);
            setCompose(true);
          }
        }}
        title="Queue this newsletter?"
        description={`Send “${subject.trim()}” to ${data.data?.counts.subscribed ?? 0} confirmed subscribers?`}
      >
        <div className="flex flex-wrap justify-end gap-3">
          <button
            type="button"
            disabled={queue.isPending}
            onClick={() => {
              setConfirm(false);
              setCompose(true);
            }}
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 font-bold text-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={queue.isPending}
            onClick={() => queue.mutate()}
            className="action-button inline-flex min-h-11 items-center justify-center gap-2"
          >
            <Send className="size-4" aria-hidden="true" />
            {queue.isPending ? "Queuing…" : "Confirm and queue"}
          </button>
        </div>
      </WorkspaceModal>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-sm text-slate-600">{label}</p>
      <strong className="mt-2 block text-2xl font-bold text-brand">
        {value.toLocaleString("en-NG")}
      </strong>
    </div>
  );
}
