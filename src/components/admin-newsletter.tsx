import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Mail, Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { api, notifyError, send } from "@/lib/api";
import { receiptDate } from "@/lib/receipt";
import { SectionLoading } from "./section-loading";
import { WorkspaceModal } from "./workspace-shell";

type Campaigns = {
  counts: { subscribed: number; pending: number; unsubscribed: number };
  campaigns: { id: string; subject: string; recipient_count: number; created_at: string }[];
};

export function AdminNewsletter({ userId }: { userId: string }) {
  const client = useQueryClient();
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [campaignId, setCampaignId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const data = useQuery({
    queryKey: ["private", "admin-newsletter", userId],
    queryFn: () => api<Campaigns>("admin/newsletter"),
    staleTime: 30000,
    retry: false,
  });
  const queue = useMutation({
    mutationFn: () =>
      send<{ queued: number; message: string }>("admin/newsletter/send", {
        id: campaignId,
        subject,
        body,
      }),
    onSuccess: (result) => {
      setConfirm(false);
      setSubject("");
      setBody("");
      setCampaignId(null);
      toast.success(result.message);
      void client.invalidateQueries({ queryKey: ["private", "admin-newsletter", userId] });
    },
    onError: notifyError,
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCampaignId((current) => current ?? crypto.randomUUID());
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
            <Stat label="Awaiting confirmation" value={data.data.counts.pending} />
            <Stat label="Unsubscribed" value={data.data.counts.unsubscribed} />
          </div>

          <form
            onSubmit={submit}
            className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"
          >
            <div>
              <h3 className="text-lg font-bold">Write a newsletter</h3>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                It will go only to people who confirmed their subscription. Each email includes an
                unsubscribe link.
              </p>
            </div>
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
                placeholder="A clear subject your subscribers will recognize"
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
                placeholder="Write your newsletter message"
              />
              <span className="block text-right text-xs font-normal text-slate-500">
                {body.length}/5000
              </span>
            </label>
            <button
              type="submit"
              disabled={!data.data.counts.subscribed || queue.isPending}
              className="action-button inline-flex min-h-11 items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="size-4" aria-hidden="true" />
              Queue newsletter
            </button>
            {!data.data.counts.subscribed && (
              <p className="text-sm text-slate-500">
                There are no confirmed subscribers to send to yet.
              </p>
            )}
          </form>

          <section
            className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"
            aria-labelledby="campaign-history-title"
          >
            <h3 id="campaign-history-title" className="text-lg font-bold">
              Recent campaigns
            </h3>
            {data.data.campaigns.length ? (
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
            ) : (
              <p className="mt-2 text-sm text-slate-600">Your queued campaigns will appear here.</p>
            )}
          </section>
        </>
      )}

      <WorkspaceModal
        open={confirm}
        onClose={() => !queue.isPending && setConfirm(false)}
        title="Queue this newsletter?"
        description={`This will send “${subject.trim()}” to ${data.data?.counts.subscribed ?? 0} confirmed subscribers. The email worker will deliver it and retry temporary failures.`}
      >
        <div className="flex flex-wrap justify-end gap-3">
          <button
            type="button"
            disabled={queue.isPending}
            onClick={() => setConfirm(false)}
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
