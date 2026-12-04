import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Clock3, Mail, MapPin, Phone, ShieldCheck, UserRound } from "lucide-react";
import { toast } from "sonner";
import { openCookieSettings } from "@/lib/cookie-preferences";
import { send, notifyError } from "@/lib/api";
import type { PublicSettings } from "@/lib/contracts";
import { policyDefaults } from "@/lib/business";
import { Field } from "./account-page";
import { SiteShell } from "./site-shell";

const titles: Record<string, string> = {
  about: "About ReliefPoint",
  contact: "Contact our pharmacy",
  "privacy-policy": "Privacy policy",
  "refund-policy": "Refund policy",
  "shipping-policy": "Shipping policy",
  "terms-and-conditions": "Terms and conditions",
};

const descriptions: Record<string, string> = {
  about: "Pharmacy care and everyday health support for families across Nigeria.",
  contact: "Reach our pharmacy team for help with your order, medicines or services.",
  "privacy-policy": "How ReliefPoint uses and protects the information you share with us.",
  "refund-policy": "What to do if an item is incorrect, damaged or cannot be supplied.",
  "shipping-policy": "Delivery availability, fees and what to expect after placing an order.",
  "terms-and-conditions": "The terms that apply when you use our website and pharmacy services.",
};

function PolicyCopy({ text }: { text: string }) {
  const blocks = text
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean);
  const tokenPattern =
    /(support@reliefpointpharmacy\.com|\+234 706 589 9908|Privacy Policy|Refund Policy|Shipping Policy)/g;
  return (
    <div className="space-y-5 text-[15px] leading-7 text-slate-700 sm:text-base">
      {blocks.map((block, index) => (
        <p key={`${index}-${block.slice(0, 12)}`}>
          {block.split(tokenPattern).map((token, tokenIndex) => {
            if (token === "support@reliefpointpharmacy.com")
              return (
                <a
                  key={tokenIndex}
                  className="font-semibold text-brand underline underline-offset-4"
                  href="mailto:support@reliefpointpharmacy.com"
                >
                  {token}
                </a>
              );
            if (token === "+234 706 589 9908")
              return (
                <a
                  key={tokenIndex}
                  className="font-semibold text-brand underline underline-offset-4"
                  href="tel:+2347065899908"
                >
                  {token}
                </a>
              );
            const policyRoutes: Record<
              string,
              "/privacy-policy" | "/refund-policy" | "/shipping-policy"
            > = {
              "Privacy Policy": "/privacy-policy",
              "Refund Policy": "/refund-policy",
              "Shipping Policy": "/shipping-policy",
            };
            const route = policyRoutes[token];
            return route ? (
              <Link
                key={tokenIndex}
                to={route}
                className="font-semibold text-brand underline underline-offset-4"
              >
                {token}
              </Link>
            ) : (
              token
            );
          })}
        </p>
      ))}
    </div>
  );
}

function InfoCard({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-4 flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-blue-50 text-brand">
          {icon}
        </span>
        <h2 className="text-lg font-bold text-brand-ink">{title}</h2>
      </div>
      <div className="space-y-2 text-sm leading-6 text-slate-600">{children}</div>
    </section>
  );
}

export function BusinessPage({ kind, settings }: { kind: string; settings: PublicSettings }) {
  const [busy, setBusy] = useState(false);
  const policy =
    kind === "terms-and-conditions"
      ? settings.terms_text || policyDefaults.terms_text
      : kind === "privacy-policy"
        ? settings.privacy_text || policyDefaults.privacy_text
        : kind === "refund-policy"
          ? settings.refund_text || policyDefaults.refund_text
          : settings.shipping_text || policyDefaults.shipping_text;
  const isPolicy = kind.includes("policy") || kind === "terms-and-conditions";

  return (
    <SiteShell>
      <div className="mx-auto max-w-5xl">
        <section className="mb-8 overflow-hidden rounded-3xl bg-gradient-to-br from-blue-50 via-white to-lime-50 px-5 py-8 sm:px-9 sm:py-10">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">
            ReliefPoint Pharmacy
          </p>
          <h1 className="mt-3 max-w-3xl text-3xl font-extrabold leading-tight tracking-tight text-brand-ink sm:text-4xl">
            {titles[kind] ?? "ReliefPoint Pharmacy"}
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
            {descriptions[kind] ?? "Pharmacy support for your everyday health."}
          </p>
          {!isPolicy && (
            <div className="mt-6 grid grid-cols-2 gap-3">
              <Link
                to="/"
                className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-xl bg-lime-400 px-2 py-2.5 text-xs font-bold text-brand-ink shadow-sm transition hover:bg-lime-300 sm:px-5 sm:text-sm"
              >
                Shop products
              </Link>
              {kind === "about" ? (
                <Link
                  to="/contact"
                  className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-xl border border-brand/20 bg-white px-2 py-2.5 text-xs font-bold text-brand transition hover:bg-blue-50 sm:px-5 sm:text-sm"
                >
                  Talk to our team
                </Link>
              ) : (
                <a
                  href="https://wa.me/2347065899908"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-xl border border-brand/20 bg-white px-2 py-2.5 text-xs font-bold text-brand transition hover:bg-blue-50 sm:px-5 sm:text-sm"
                >
                  Chat on WhatsApp
                </a>
              )}
            </div>
          )}
        </section>

        {kind === "about" ? (
          <div className="grid gap-5 md:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7 md:col-span-2">
              <h2 className="text-xl font-bold text-brand-ink">Care that fits everyday life</h2>
              <p className="mt-3 max-w-3xl leading-7 text-slate-600">
                {settings.about_intro ||
                  "Relief Point Pharmacy helps people in Nigeria access medicines, health products and pharmacist support with convenient delivery. Our team supports prescription review, everyday wellness and informed choices about your health."}
              </p>
            </section>
            <InfoCard icon={<UserRound size={20} />} title="Founder">
              <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:text-left">
                {settings.founder_photo && (
                  <img
                    src={settings.founder_photo}
                    alt={settings.founder_name || "Founder of ReliefPoint Pharmacy"}
                    className="aspect-[4/5] w-full max-w-40 rounded-xl object-cover"
                    width={320}
                    height={400}
                    loading="lazy"
                  />
                )}
                <div>
                  <p className="font-semibold text-brand-ink">
                    {settings.founder_name || "Pharm. Chisom Onyejegbu"}
                  </p>
                  <p>{settings.founder_title || "Founder, ReliefPoint Pharmacy"}</p>
                </div>
              </div>
            </InfoCard>
            <InfoCard icon={<ShieldCheck size={20} />} title="Licenses & memberships">
              <div className="mb-4 flex flex-nowrap items-center gap-2 sm:gap-3">
                {settings.pcn_logo && (
                  <img
                    src={settings.pcn_logo}
                    alt="Pharmacy Council of Nigeria"
                    className="h-20 min-w-0 max-w-24 flex-1 basis-0 rounded-lg bg-slate-50 p-2 object-contain"
                    width={96}
                    height={80}
                    loading="lazy"
                  />
                )}
                <img
                  src={settings.acpn_logo || "/acpn-logo.jpg"}
                  alt="Association of Community Pharmacists of Nigeria"
                  className="h-20 min-w-0 max-w-24 flex-1 basis-0 rounded-lg bg-slate-50 p-2 object-contain"
                  width={148}
                  height={148}
                  loading="lazy"
                />
                <img
                  src={settings.psn_logo || "/psn-logo.jpg"}
                  alt="Pharmaceutical Society of Nigeria"
                  className="h-20 min-w-0 max-w-24 flex-1 basis-0 rounded-lg bg-slate-50 p-2 object-contain"
                  width={148}
                  height={148}
                  loading="lazy"
                />
              </div>
            </InfoCard>
            {settings.pharmacy_photo && (
              <figure className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:col-span-2">
                <img
                  src={settings.pharmacy_photo}
                  alt="ReliefPoint Pharmacy"
                  className="aspect-[16/7] w-full object-cover"
                  width={1600}
                  height={700}
                  loading="lazy"
                />
              </figure>
            )}
            <div className="md:col-span-2">
              <InfoCard icon={<MapPin size={20} />} title="Visit or contact us">
                {settings.address && <p>{settings.address}</p>}
                {settings.address && (
                  <div className="mt-3 overflow-hidden rounded-xl border border-slate-200">
                    <iframe
                      title={`Map to ReliefPoint Pharmacy at ${settings.address}`}
                      src={`https://www.google.com/maps?q=${encodeURIComponent(settings.address)}&output=embed`}
                      className="h-64 w-full border-0 sm:h-80"
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                      allowFullScreen
                    />
                  </div>
                )}
                <a
                  className="inline-flex items-center gap-2 font-semibold text-brand underline underline-offset-4"
                  href="mailto:support@reliefpointpharmacy.com"
                >
                  <Mail size={15} />
                  support@reliefpointpharmacy.com
                </a>
                <a
                  className="inline-flex items-center gap-2 font-semibold text-brand underline underline-offset-4"
                  href="tel:+2347065899908"
                >
                  <Phone size={15} />
                  +234 706 589 9908
                </a>
              </InfoCard>
            </div>
            {settings.opening_hours && (
              <InfoCard icon={<Clock3 size={20} />} title="Opening hours">
                <p>{settings.opening_hours}</p>
              </InfoCard>
            )}
          </div>
        ) : kind === "contact" ? (
          <div className="grid items-start gap-5 lg:grid-cols-[0.85fr_1.15fr]">
            <div className="grid gap-4">
              <InfoCard icon={<Mail size={20} />} title="Email">
                <a
                  className="font-semibold text-brand underline underline-offset-4"
                  href="mailto:support@reliefpointpharmacy.com"
                >
                  support@reliefpointpharmacy.com
                </a>
              </InfoCard>
              <InfoCard icon={<Phone size={20} />} title="Call or WhatsApp">
                <a
                  className="font-semibold text-brand underline underline-offset-4"
                  href="tel:+2347065899908"
                >
                  +234 706 589 9908
                </a>
                <a
                  className="inline-flex rounded-lg bg-blue-50 px-3 py-2 font-semibold text-brand hover:bg-blue-100"
                  href="https://wa.me/2347065899908"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Message us on WhatsApp
                </a>
              </InfoCard>
              {settings.address && (
                <InfoCard icon={<MapPin size={20} />} title="Our address">
                  <address className="not-italic">{settings.address}</address>
                </InfoCard>
              )}
              {settings.opening_hours && (
                <InfoCard icon={<Clock3 size={20} />} title="Opening hours">
                  <p>{settings.opening_hours}</p>
                </InfoCard>
              )}
            </div>
            <form
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                const form = e.currentTarget;
                try {
                  await send("contact", Object.fromEntries(new FormData(form)));
                  form.reset();
                  toast.success("Your message has been sent. Our team will get back to you.");
                } catch (error) {
                  notifyError(error);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <h2 className="text-xl font-bold text-brand-ink">Send us a message</h2>
              <p className="mb-5 mt-1 text-sm leading-6 text-slate-600">
                We’ll get back to you as soon as we can.
              </p>
              <div className="space-y-4">
                <Field label="Your name" name="name" required minLength={2} />
                <Field label="Email" name="email" type="email" required />
                <label className="block text-sm font-semibold text-brand-ink">
                  Message
                  <textarea
                    name="message"
                    className="commerce-input mt-2 min-h-36"
                    required
                    minLength={10}
                    maxLength={5000}
                  />
                </label>
                <button className="action-button w-full" disabled={busy}>
                  {busy ? "Sending…" : "Send message"}
                </button>
              </div>
            </form>
          </div>
        ) : policy ? (
          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8 lg:p-10">
            <PolicyCopy text={policy} />
            <aside className="mt-8 flex flex-col gap-3 rounded-xl bg-blue-50 p-4 text-sm sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <p className="text-slate-700">
                Questions about this policy? Our pharmacy team can help.
              </p>
              <Link
                to="/contact"
                className="inline-flex min-h-10 items-center justify-center rounded-lg bg-brand px-4 py-2 font-semibold text-white hover:bg-brand/90"
              >
                Contact us
              </Link>
            </aside>
          </article>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="leading-7 text-slate-700">
              This policy is being finalised. Please contact our team for the current terms before
              placing an order.
            </p>
            <a
              className="mt-4 inline-flex min-h-10 items-center rounded-lg bg-brand px-4 py-2 font-semibold text-white"
              href="mailto:support@reliefpointpharmacy.com"
            >
              Email the pharmacy
            </a>
            <button
              type="button"
              className="ml-3 text-sm font-semibold text-brand underline underline-offset-4"
              onClick={openCookieSettings}
            >
              Cookie settings
            </button>
          </div>
        )}
      </div>
    </SiteShell>
  );
}
