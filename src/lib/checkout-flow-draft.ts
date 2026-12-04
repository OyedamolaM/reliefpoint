import { z } from "zod";
import { CHECKOUT_FLOW_STORAGE_KEY } from "./cookie-preferences";

const MAX_AGE = 7 * 86400000;
const payerSchema = z.object({
  name: z.string().max(120),
  email: z.string().max(180),
  phone: z.string().max(40),
});
const draftSchema = z.object({
  owner: z.string().max(128),
  version: z.literal(1),
  expires: z.number().finite(),
  payer: payerSchema,
  fulfillment: z.enum(["delivery", "pickup"]),
  internationalBuyer: z.boolean(),
  payerIsRecipient: z.boolean(),
  promoCode: z.string().max(32),
  pointsToRedeem: z.number().int().min(0).max(1000000),
});
export type CheckoutFlowDraft = z.infer<typeof draftSchema>;
type DraftFields = Omit<CheckoutFlowDraft, "owner" | "version" | "expires">;

function read(storage: Storage, owner: string): DraftFields | null {
  let raw: unknown;
  try {
    raw = JSON.parse(storage.getItem(CHECKOUT_FLOW_STORAGE_KEY) || "null");
  } catch {
    storage.removeItem(CHECKOUT_FLOW_STORAGE_KEY);
    return null;
  }
  const result = draftSchema.safeParse(raw);
  if (
    !result.success ||
    result.data.owner !== owner ||
    result.data.expires <= Date.now() ||
    result.data.expires > Date.now() + MAX_AGE
  ) {
    storage.removeItem(CHECKOUT_FLOW_STORAGE_KEY);
    return null;
  }
  const { owner: _owner, version: _version, expires: _expires, ...fields } = result.data;
  return fields;
}

export function loadCheckoutFlowDraft(owner: string): DraftFields | null {
  if (typeof window === "undefined") return null;
  try {
    return read(sessionStorage, owner) ?? read(localStorage, owner);
  } catch {
    return null;
  }
}

export function saveCheckoutFlowDraft(owner: string, fields: DraftFields) {
  if (typeof window === "undefined") return;
  const result = draftSchema.safeParse({
    ...fields,
    owner,
    version: 1,
    expires: Date.now() + MAX_AGE,
  });
  if (!result.success) return;
  const value = JSON.stringify(result.data);
  try {
    sessionStorage.setItem(CHECKOUT_FLOW_STORAGE_KEY, value);
  } catch {
    /* The current checkout remains usable if session storage is unavailable. */
  }
  try {
    localStorage.setItem(CHECKOUT_FLOW_STORAGE_KEY, value);
  } catch {
    /* The current-tab draft is enough to restore this checkout. */
  }
}

export function clearCheckoutFlowDraft() {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(CHECKOUT_FLOW_STORAGE_KEY);
    localStorage.removeItem(CHECKOUT_FLOW_STORAGE_KEY);
  } catch {
    /* Browser storage may be unavailable. */
  }
}
