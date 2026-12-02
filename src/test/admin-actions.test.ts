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
