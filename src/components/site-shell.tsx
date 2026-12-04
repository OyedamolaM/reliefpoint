import { Link } from "@tanstack/react-router";
import { type ReactNode } from "react";
import { openCookieSettings } from "@/lib/cookie-preferences";
import { SocialLinks } from "./social-links";
import { useCommerce } from "./commerce-provider";
import { StoreHeader } from "./pharmacy-storefront";

export function SiteShell({ children }: { children: ReactNode }) {
  const shop = useCommerce();

  return (
    <div className="min-h-screen bg-white text-brand-ink">
      <StoreHeader />

      <main className="mx-auto min-h-[55vh] max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        {children}
      </main>
      <footer className="mt-12 bg-brand px-4 py-10 text-white sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="grid gap-8 border-b border-white/20 pb-8 sm:grid-cols-2 lg:grid-cols-[1.1fr_0.9fr_0.9fr_1.2fr]">
            <div>
              <Link to="/" className="text-lg font-extrabold">
                ReliefPoint Pharmacy
              </Link>
              <p className="mt-3 max-w-sm text-sm leading-6 text-blue-100">
                Everyday health products and pharmacy support, with convenient delivery across
                Nigeria.
              </p>
              <div className="mt-4">
                <SocialLinks settings={shop.settings} />
              </div>
            </div>
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-blue-100">Explore</h2>
              <nav className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                <Link to="/">Shop products</Link>
                <Link to="/health-tips">Health tips</Link>
                <Link to="/about">About us</Link>
                <Link to="/contact">Contact us</Link>
                <Link to="/account">My account</Link>
                <button type="button" className="text-left" onClick={shop.openCart}>
                  Your cart ({shop.count})
                </button>
              </nav>
            </div>
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-blue-100">
                Help & policies
              </h2>
              <nav className="mt-3 grid gap-2 text-sm">
                <Link to="/shipping-policy">Shipping policy</Link>
                <Link to="/refund-policy">Refund policy</Link>
                <Link to="/privacy-policy">Privacy policy</Link>
                <Link to="/terms-and-conditions">Terms and conditions</Link>
                <button type="button" className="text-left" onClick={openCookieSettings}>
                  Cookie settings
                </button>
              </nav>
            </div>
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-blue-100">
                Pharmacy information
              </h2>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <img
                  src={shop.settings.pcn_logo || "/pcn-logo.webp"}
                  alt="Pharmacists Council of Nigeria"
                  className="size-14 rounded-lg bg-white p-1 object-contain"
                  width={80}
                  height={80}
                  loading="lazy"
                />
                <img
                  src={shop.settings.acpn_logo || "/acpn-logo.jpg"}
                  alt="Association of Community Pharmacists of Nigeria"
                  className="size-14 rounded-lg bg-white p-1 object-contain"
                  width={80}
                  height={80}
                  loading="lazy"
                />
                <img
                  src={shop.settings.psn_logo || "/psn-logo.jpg"}
                  alt="Pharmaceutical Society of Nigeria"
                  className="size-14 rounded-lg bg-white p-1 object-contain"
                  width={80}
                  height={80}
                  loading="lazy"
                />
              </div>
              <p className="mt-3 text-sm font-semibold">
                {shop.settings.founder_name || "Pharm Chisom Onyejegbu"}
              </p>
              {shop.settings.address && (
                <p className="mt-2 text-sm leading-5 text-blue-100">{shop.settings.address}</p>
              )}
              {shop.settings.opening_hours && (
                <p className="mt-2 text-sm text-blue-100">{shop.settings.opening_hours}</p>
              )}
            </div>
          </div>
          <div className="flex flex-col gap-4 pt-6 text-sm text-blue-100 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {shop.settings.address && <span>{shop.settings.address}</span>}
              <a href="mailto:support@reliefpointpharmacy.com">support@reliefpointpharmacy.com</a>
              <a href="tel:+2347065899908">+234 706 589 9908</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
