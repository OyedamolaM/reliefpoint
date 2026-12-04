import { useEffect, useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  cookieSettingsEvent,
  saveCookiePreferences,
  useCookiePreferences,
} from "@/lib/cookie-preferences";
export function CookieNotice() {
  const pathname = useLocation({ select: (location) => location.pathname });
  const adminArea = pathname === "/admin" || pathname.startsWith("/admin/");
  const choice = useCookiePreferences();
  const [open, setOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  useEffect(() => {
    if (adminArea || (choice !== null && !open)) return undefined;
    const update = () =>
      setDialogOpen(!!document.querySelector('[role="dialog"][data-state="open"]'));
    const observer = new MutationObserver(update);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-state"],
    });
    update();
    return () => observer.disconnect();
  }, [choice, open, adminArea]);
  useEffect(() => {
    if (adminArea) return;
    const show = () => setOpen(true);
    window.addEventListener(cookieSettingsEvent, show);
    return () => window.removeEventListener(cookieSettingsEvent, show);
  }, [adminArea]);
  if (adminArea || dialogOpen || choice === undefined || (choice !== null && !open)) return null;
  const save = (remember: boolean) => {
    if (!saveCookiePreferences(remember)) toast.info("Your cookie choice is saved for this visit.");
    setOpen(false);
  };
  return (
    <section
      aria-label="Cookie choices"
      className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 text-brand-ink shadow-2xl sm:inset-x-6 sm:bottom-5"
    >
      <h2 className="text-base font-bold">Cookies on this website</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        We use necessary cookies for sign-in and checkout. An unfinished checkout is saved on this
        device for up to seven days so you can continue where you left off. If you accept, we also
        remember your basket and saved items for your next visit. We do not use advertising or
        tracking cookies.
      </p>
      <p className="mt-2 text-xs text-slate-500">
        You can change your choice anytime using Cookie settings at the bottom of the page.{" "}
        <Link
          to="/privacy-policy"
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-brand underline"
        >
          Read our Privacy Policy
        </Link>
      </p>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => save(false)}
          className="rounded-xl border border-brand px-4 py-3 text-sm font-semibold text-brand hover:bg-blue-50"
        >
          Only necessary cookies
        </button>
        <button
          type="button"
          onClick={() => save(true)}
          className="rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white hover:brightness-110"
        >
          Accept cookies
        </button>
      </div>
    </section>
  );
}
