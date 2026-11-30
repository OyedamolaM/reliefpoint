import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { send, notifyError } from "@/lib/api";
import { Button } from "./ui/button";

export const newsletterPreferenceKey = "reliefpoint-newsletter";

export function NewsletterSignup({
  compact = false,
  onSubscribed,
}: {
  compact?: boolean;
  onSubscribed?: () => void;
}) {
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!consent) return;
    setBusy(true);
    try {
      const result = await send<{ message: string }>("newsletter/subscribe", { email });
      setMessage(result.message);
      try {
        localStorage.setItem(
          newsletterPreferenceKey,
          JSON.stringify({ state: "pending", at: Date.now() }),
        );
      } catch {
        // The server still records consent if browser storage is unavailable.
      }
      onSubscribed?.();
    } catch (error) {
      notifyError(error);
    } finally {
      setBusy(false);
    }
  }
  if (message)
    return (
      <p role="status" className="rounded-xl bg-blue-50 p-4 text-sm font-semibold text-brand">
        {message}
      </p>
    );
  return (
    <form onSubmit={submit} className={compact ? "space-y-3" : "space-y-4"}>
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
      <label className="flex items-start gap-2 text-xs leading-5 text-slate-600">
        <input
          className="mt-1"
          type="checkbox"
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
          required
        />
        <span>
          I agree to receive occasional pharmacy news and offers. I can unsubscribe at any time.{" "}
          <Link to="/privacy-policy" className="font-semibold text-brand underline">
            Privacy policy
          </Link>
        </span>
      </label>
      <Button className={compact ? "w-full" : "w-full sm:w-auto"} disabled={busy || !consent}>
        {busy ? "Sending…" : "Subscribe"}
      </Button>
    </form>
  );
}
