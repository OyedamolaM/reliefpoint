import { useEffect, useRef, useState, type SetStateAction } from "react";
import { z } from "zod";
import { toast } from "sonner";
import {
  clearSavedDelivery,
  clearSessionDelivery,
  DELIVERY_SESSION_STORAGE_KEY,
  DELIVERY_STORAGE_KEY,
} from "@/lib/cookie-preferences";

const contactSchema = z.object({
  name: z.string().max(120),
  email: z.string().max(180),
  phone: z.string().max(24),
  address: z.string().max(500),
  country: z.string().max(100).default("Nigeria"),
  postal_code: z.string().max(24).default(""),
  note: z.string().max(1000),
});
const fieldsSchema = z.object({
  contact: contactSchema,
  state: z.string().max(80),
  area: z.string().max(100),
  zone: z.string().max(100),
});
const storedSchema = fieldsSchema.extend({
  owner: z.string().max(128),
  version: z.literal(1),
  expires: z.number().finite(),
});
type Fields = z.infer<typeof fieldsSchema>;
type Account = {
  loading: boolean;
  user: { id: string; name: string; email: string; phone: string } | null;
};
export function useDeliveryDraft(account: Account, enabled = true) {
  const owner = account.user?.id ?? "guest";
  const defaults = (): Fields => ({
    contact: {
      name: account.user?.name ?? "",
      email: account.user?.email ?? "",
      phone: account.user?.phone ?? "",
      address: "",
      country: "Nigeria",
      postal_code: "",
      note: "",
    },
    state: "Lagos",
    area: "",
    zone: "",
  });
  const [value, setValue] = useState(() => ({ ...defaults(), owner, dirty: false }));
  const restored = useRef<string | null>(null);
  const warned = useRef(false);
  useEffect(() => {
    if (!enabled || account.loading) return;
    if (restored.current === owner) {
      return;
    }
    if (restored.current !== null) {
      clearSavedDelivery();
      try {
        const previous = JSON.parse(sessionStorage.getItem(DELIVERY_SESSION_STORAGE_KEY) || "null");
        if (previous?.owner !== owner) clearSessionDelivery();
      } catch {
        clearSessionDelivery();
      }
    }
    restored.current = owner;
    let next = defaults();
    const readStored = (raw: string | null) => {
      const parsed = storedSchema.safeParse(JSON.parse(raw || "null"));
      return parsed.success &&
        parsed.data.owner === owner &&
        parsed.data.expires > Date.now() &&
        parsed.data.expires <= Date.now() + 7 * 86400000
        ? fieldsSchema.parse(parsed.data)
        : null;
    };
    try {
      const sessionDraft = readStored(sessionStorage.getItem(DELIVERY_SESSION_STORAGE_KEY));
      const localDraft = readStored(localStorage.getItem(DELIVERY_STORAGE_KEY));
      next = sessionDraft ?? localDraft ?? defaults();
      if (!sessionDraft && !localDraft) {
        clearSavedDelivery();
        clearSessionDelivery();
      }
      if (account.user) next.contact.email = account.user.email;
    } catch {
      clearSavedDelivery();
      clearSessionDelivery();
    }
    setValue({ ...next, owner, dirty: false });
  }, [owner, account.loading, enabled]);
  useEffect(() => {
    if (
      !enabled ||
      account.loading ||
      !value.dirty ||
      value.owner !== owner ||
      restored.current !== owner
    )
      return;
    const parsed = fieldsSchema.safeParse(value);
    if (!parsed.success) return;
    const record = JSON.stringify({
      ...parsed.data,
      owner,
      version: 1,
      expires: Date.now() + 7 * 86400000,
    });
    let saved = false;
    try {
      sessionStorage.setItem(DELIVERY_SESSION_STORAGE_KEY, record);
      saved = true;
    } catch {
      /* Keep the current visit usable if session storage is unavailable. */
    }
    try {
      localStorage.setItem(DELIVERY_STORAGE_KEY, record);
      saved = true;
    } catch {
      /* Fall back to the current-tab draft. */
    }
    if (!saved) {
      if (!warned.current) {
        warned.current = true;
        toast.info(
          "Delivery details couldn't be saved on this device. You can still continue checkout.",
          { id: "delivery-storage" },
        );
      }
    }
  }, [value, owner, enabled, account.loading]);
  function update<K extends keyof Fields>(key: K, action: SetStateAction<Fields[K]>) {
    setValue((previous) => {
      const base = previous.owner === owner ? previous : { ...defaults(), owner, dirty: false };
      const next =
        typeof action === "function"
          ? (action as (old: Fields[K]) => Fields[K])(base[key])
          : action;
      return { ...base, [key]: next, dirty: true };
    });
  }
  const current = value.owner === owner ? value : defaults();
  return {
    ...current,
    setContact: (action: SetStateAction<Fields["contact"]>) => update("contact", action),
    setState: (action: SetStateAction<string>) => update("state", action),
    setArea: (action: SetStateAction<string>) => update("area", action),
    setZone: (action: SetStateAction<string>) => update("zone", action),
    clear: () => {
      clearSavedDelivery();
      clearSessionDelivery();
      setValue({ ...defaults(), owner, dirty: false });
    },
  };
}
