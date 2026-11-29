import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Bell, CheckCircle2, Clock3, Loader2, Mail, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { api, notifyError, send } from "@/lib/api";
import { emailStatusLabel, type EmailDelivery } from "@/lib/email-delivery";
import { receiptDate } from "@/lib/receipt";
import { orderReadOptions, orderRefreshInterval } from "@/lib/order-updates";
import { useDebouncedSearch } from "@/hooks/use-debounced-search";
import { SearchInput } from "./search-input";
import { SectionLoading } from "./section-loading";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "./ui/dialog";

type Notification = {
  id: string;
  email: string;
  subject: string;
  status: string;
  created_at: string;
  order_id?: string | null;
  delivery?: EmailDelivery;
};
type Page = { rows: Notification[]; more: boolean };

export function AdminNotifications({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const query = useDebouncedSearch(search);
  const title = useRef<HTMLHeadingElement>(null);
  const client = useQueryClient();
  const data = useInfiniteQuery({
    queryKey: ["private", "admin-notifications", userId, query, filter],
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      api<Page>(
        `admin/notification_outbox?page=${pageParam}&q=${encodeURIComponent(query)}&status=${filter}`,
        orderReadOptions,
      ),
    getNextPageParam: (last, pages) => (last.more ? pages.length : undefined),
    enabled: open,
    staleTime: 30000,
    retry: false,
    refetchInterval: open ? orderRefreshInterval : false,
    refetchIntervalInBackground: false,
  });
  const retry = useMutation({
    mutationFn: (id: string) => send("admin/actions/retry-mail", { id }),
    onSuccess: () => {
      toast.success("Email queued for another attempt.");
      void client.invalidateQueries({ queryKey: ["private", "admin-notifications"] });
      void client.invalidateQueries({ queryKey: ["private", "order"] });
    },
    onError: notifyError,
  });
  useEffect(() => {
    if (open && data.error) notifyError(data.error);
  }, [open, data.error]);
  const messages = data.data?.pages.flatMap((page) => page.rows) ?? [];
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label="Notifications"
          title="Notifications"
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-brand transition hover:bg-blue-50 focus-visible:ring-2 focus-visible:ring-brand"
        >
          <Bell className="size-5" aria-hidden="true" />
        </button>
      </DialogTrigger>
      <DialogContent
        className="flex max-h-[85dvh] w-[calc(100%-1.5rem)] max-w-md flex-col gap-0 overflow-hidden rounded-2xl border-slate-200 bg-white p-0 sm:max-h-[calc(100dvh-7rem)] sm:left-auto sm:right-5 sm:top-24 sm:translate-x-0 sm:translate-y-0"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          title.current?.focus();
        }}
      >
        <div className="border-b border-slate-100 p-5 pr-12">
          <DialogTitle
            ref={title}
            tabIndex={-1}
            className="flex items-center gap-2 text-lg font-bold outline-none"
          >
            <Bell className="size-5 text-brand" aria-hidden="true" />
            Notifications
          </DialogTitle>
          <DialogDescription className="mt-2 text-sm">
            Customer emails and updates
          </DialogDescription>
        </div>
        <div className="space-y-3 border-b border-slate-100 bg-slate-50/70 p-4">
          <SearchInput
            aria-label="Search notifications"
            placeholder="Search by email or subject"
            value={search}
            onValueChange={setSearch}
          />
          <div className="flex gap-2" aria-label="Notification filters">
            {(
              [
                ["all", "All"],
                ["waiting", "Waiting"],
                ["failed", "Failed"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={filter === key}
                onClick={() => setFilter(key)}
                className={`min-h-10 rounded-full px-4 text-sm transition ${filter === key ? "bg-brand text-white" : "border border-slate-200 bg-white text-slate-600 hover:bg-blue-50"}`}
              >
                {label}
              </button>
            ))}
            {data.isFetching && !data.isPending && (
              <Loader2
                className="ml-auto size-4 self-center animate-spin text-brand"
                aria-label="Updating notifications"
              />
            )}
          </div>
        </div>
        <div
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4"
          aria-busy={data.isPending}
        >
          {data.isPending && <SectionLoading label="Loading notifications" compact />}
          {data.isError && (
            <div
              role="alert"
              className="rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-800"
            >
              <p>Notifications couldn’t load. Please try again.</p>
              <button
                type="button"
                className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-lg border border-red-200 bg-white px-3"
                onClick={() => void data.refetch()}
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                Try again
              </button>
            </div>
          )}
          {!data.isPending && !data.isError && messages.length === 0 && (
            <div className="flex min-h-48 flex-col items-center justify-center px-4 text-center">
              <Bell className="mb-3 size-8 text-slate-300" aria-hidden="true" />
              <p className="font-bold">No notifications found</p>
              <p className="mt-1 text-sm text-slate-500">
                {search || filter !== "all"
                  ? "Try another search or filter."
                  : "Customer emails will appear here."}
              </p>
            </div>
          )}
          <ul className="space-y-3">
            {messages.map((message) => {
              const failed = message.status === "failed" || message.delivery?.state === "failed";
              const delivered = message.delivery?.state === "delivered";
              const waiting =
                ["pending", "processing"].includes(message.status) ||
                message.delivery?.state === "delayed";
              const Icon = failed
                ? AlertCircle
                : delivered
                  ? CheckCircle2
                  : waiting
                    ? Clock3
                    : Mail;
              const tone = failed
                ? "bg-red-50 text-red-700"
                : delivered
                  ? "bg-green-50 text-green-800"
                  : waiting
                    ? "bg-amber-50 text-amber-800"
                    : "bg-blue-50 text-brand";
              return (
                <li key={message.id} className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex items-start gap-3">
                    <span
                      className={`inline-flex size-9 shrink-0 items-center justify-center rounded-xl ${tone}`}
                    >
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm font-bold leading-5">{message.subject}</p>
                      <p className="mt-1 break-all text-xs text-slate-500">{message.email}</p>
                      <time
                        dateTime={message.created_at}
                        className="mt-1 block text-xs text-slate-500"
                      >
                        {receiptDate(message.created_at)} WAT
                      </time>
                    </div>
                  </div>
                  <p
                    className={`mt-3 w-fit max-w-full rounded-lg px-2.5 py-1.5 text-xs font-bold ${tone}`}
                  >
                    {emailStatusLabel(message.status, message.delivery)}
                  </p>
                  {(message.order_id || message.status === "failed") && (
                    <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                      {message.order_id && (
                        <Link
                          to="/admin/orders/$id"
                          params={{ id: message.order_id }}
                          onClick={() => setOpen(false)}
                          className="inline-flex min-h-10 items-center justify-center rounded-lg border border-brand/20 px-3 text-sm font-bold text-brand hover:bg-blue-50"
                        >
                          View order
                        </Link>
                      )}
                      {message.status === "failed" && (
                        <button
                          type="button"
                          disabled={retry.isPending}
                          onClick={() => retry.mutate(message.id)}
                          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 text-sm text-slate-700 disabled:opacity-50"
                        >
                          {retry.isPending && retry.variables === message.id ? (
                            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                          ) : (
                            <RotateCcw className="size-4" aria-hidden="true" />
                          )}
                          Retry email
                        </button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {data.hasNextPage && (
            <button
              type="button"
              onClick={() => void data.fetchNextPage()}
              disabled={data.isFetchingNextPage}
              className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm text-brand disabled:opacity-50"
            >
              {data.isFetchingNextPage && (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              )}
              Load more
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
