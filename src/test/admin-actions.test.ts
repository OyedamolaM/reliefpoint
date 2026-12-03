// @vitest-environment node
import { describe, it, expect, vi } from "vitest";
import type { Context } from "@/server/session";
vi.mock("@/server/session", () => ({
  requireStaff: async () => ({
    id: "00000000-0000-4000-8000-000000000001",
    roles: ["owner"],
    aal: "aal2",
  }),
  audit: async () => {},
  rate: async () => {},
}));
import { adminAction } from "@/server/admin";
describe("successful administrative mutations", () => {
  it("archives a product before it can be permanently deleted", async () => {
    const maybeSingle = vi
      .fn()
      .mockResolvedValue({ data: { id: "00000000-0000-4000-8000-000000000002" }, error: null });
    const select = vi.fn(() => ({ maybeSingle }));
    const eq = vi.fn(() => ({ select }));
    const update = vi.fn(() => ({ eq }));
    const ctx = { db: { from: () => ({ update }) } } as unknown as Context;

    await expect(
      adminAction(ctx, "archive-product", { id: "00000000-0000-4000-8000-000000000002" }),
    ).resolves.toEqual({ message: "Changes saved." });
    expect(update).toHaveBeenCalledWith({ active: false, updated_at: expect.any(String) });
    expect(eq).toHaveBeenCalledWith("id", "00000000-0000-4000-8000-000000000002");
  });

  it.each(["prescription-review", "delivery", "inventory-adjust"])(
    "accepts the empty PostgreSQL response from %s",
    async (action) => {
      const rpc = vi.fn().mockResolvedValue({ data: null, error: null });
      const ctx = {
        db: {
          rpc,
          from: () => ({
            select: () => ({
              eq: () => ({
                single: async () => ({
                  data: { zone_snapshot: { fulfillment_method: "delivery" } },
                  error: null,
                }),
              }),
            }),
          }),
        },
      } as unknown as Context;
      const value =
        action === "prescription-review" ? "approved" : action === "delivery" ? "processing" : "";
      const result = await adminAction(ctx, action, {
        id: "00000000-0000-4000-8000-000000000002",
        value,
        amount: 1,
        note: "Approved",
        request_id: "00000000-0000-4000-8000-000000000003",
      });
      expect("message" in result ? result.message : "").toBe(
        action === "delivery" ? "Tracking updated. Customer email queued." : "Changes saved.",
      );
      expect(rpc).toHaveBeenCalledOnce();
    },
  );
});
