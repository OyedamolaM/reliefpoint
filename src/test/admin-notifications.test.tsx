import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { render } from "./render";

const state = vi.hoisted(() => ({
  calls: [] as string[],
  writes: [] as unknown[],
  fail: false,
  retried: false,
}));
vi.mock("@/lib/api", () => ({
  notifyError: vi.fn(),
  api: vi.fn(async (path: string) => {
    state.calls.push(path);
    if (state.fail) throw new Error("Unavailable");
    const url = new URL(path, "https://test.example/");
    const status = url.searchParams.get("status"),
      search = url.searchParams.get("q") || "";
    const rows = [
      {
        id: "sent",
        subject: "Payment received",
        email: "buyer@example.com",
        status: "sent",
        order_id: "00000000-0000-4000-8000-000000000001",
        created_at: "2026-11-29T10:00:00Z",
      },
      {
        id: "failed",
        subject: "Delivery update",
        email: "other@example.com",
        status: state.retried ? "pending" : "failed",
        created_at: "2026-11-29T10:01:00Z",
      },
      {
        id: "waiting",
        subject: "Receipt email",
        email: "third@example.com",
        status: "pending",
        created_at: "2026-11-29T10:02:00Z",
      },
    ].filter(
      (row) =>
        (!search || (row.subject + row.email).toLowerCase().includes(search.toLowerCase())) &&
        (status === "failed"
          ? row.status === "failed"
          : status === "waiting"
            ? row.status === "pending"
            : true),
    );
    const offset = Number(url.searchParams.get("page")) * 2;
    return { rows: rows.slice(offset, offset + 2), more: rows.length > offset + 2 };
  }),
  send: vi.fn(async (path: string, body: unknown) => {
    state.writes.push({ path, body });
    state.retried = true;
    return {};
  }),
}));
import { AdminNotifications } from "@/components/admin-notifications";
beforeEach(() => {
  state.calls = [];
  state.writes = [];
  state.fail = false;
  state.retried = false;
});
afterEach(cleanup);
async function openPanel() {
  render(<AdminNotifications userId="admin" />);
  fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
  const panel = screen.getByRole("dialog", { name: "Notifications" });
  await within(panel).findByText("Payment received");
  return within(panel);
}
it("loads only when the bell opens and presents safe status labels and an order link", async () => {
  render(<AdminNotifications userId="admin" />);
  expect(state.calls).toHaveLength(0);
  const bell = screen.getByRole("button", { name: "Notifications" });
  fireEvent.click(bell);
  const panel = within(screen.getByRole("dialog", { name: "Notifications" }));
  expect(await panel.findByText("Payment received")).toBeVisible();
  expect(panel.getByText("Sent — delivery not yet confirmed")).toBeVisible();
  expect(panel.getByText("Failed to send")).toBeVisible();
  expect(panel.getByRole("link", { name: "View order" })).toHaveAttribute(
    "href",
    "/admin/orders/00000000-0000-4000-8000-000000000001",
  );
  expect(panel.getByRole("heading", { name: "Notifications" })).toHaveFocus();
  fireEvent.click(panel.getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
it("filters waiting and failed messages without leaving the current admin page", async () => {
  const panel = await openPanel();
  fireEvent.click(panel.getByRole("button", { name: "Waiting" }));
  expect(await panel.findByText("Receipt email")).toBeVisible();
  expect(panel.queryByText("Payment received")).not.toBeInTheDocument();
  fireEvent.click(panel.getByRole("button", { name: "Failed" }));
  expect(await panel.findByText("Delivery update")).toBeVisible();
  expect(panel.queryByText("Receipt email")).not.toBeInTheDocument();
});
it("searches after two seconds and restores the default list when cleared", async () => {
  const panel = await openPanel();
  fireEvent.change(panel.getByRole("searchbox", { name: "Search notifications" }), {
    target: { value: "other@example.com" },
  });
  expect(state.calls.some((path) => path.includes("q=other"))).toBe(false);
  await waitFor(
    () => expect(state.calls.some((path) => path.includes("q=other%40example.com"))).toBe(true),
    { timeout: 3500 },
  );
  await waitFor(() => expect(panel.queryByText("Payment received")).not.toBeInTheDocument());
  fireEvent.click(panel.getByRole("button", { name: "Clear search" }));
  expect(await panel.findByText("Payment received")).toBeVisible();
});
it("loads further notifications with pagination", async () => {
  const panel = await openPanel();
  fireEvent.click(panel.getByRole("button", { name: "Load more" }));
  expect(await panel.findByText("Receipt email")).toBeVisible();
  expect(panel.getByText("Payment received")).toBeVisible();
  expect(panel.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
});
it("retries only a failed send and updates its status", async () => {
  const panel = await openPanel();
  fireEvent.click(panel.getByRole("button", { name: "Retry email" }));
  await waitFor(() =>
    expect(state.writes).toEqual([{ path: "admin/actions/retry-mail", body: { id: "failed" } }]),
  );
  expect(await panel.findByText("Waiting to send")).toBeVisible();
  expect(panel.queryByRole("button", { name: "Retry email" })).not.toBeInTheDocument();
});
it("provides a retry when loading fails", async () => {
  state.fail = true;
  render(<AdminNotifications userId="admin" />);
  fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
  const panel = within(screen.getByRole("dialog", { name: "Notifications" }));
  expect(await panel.findByRole("alert")).toBeVisible();
  state.fail = false;
  fireEvent.click(panel.getByRole("button", { name: "Try again" }));
  expect(await panel.findByText("Payment received")).toBeVisible();
});
