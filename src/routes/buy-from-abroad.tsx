import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Globe2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StoreHeader } from "@/components/pharmacy-storefront";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/buy-from-abroad")({
  head: () => ({
    meta: pageMeta(
      "Send Medicines to Nigeria From Abroad | ReliefPoint Pharmacy",
      "Order from the UK, US, Canada or anywhere worldwide. Send medicines and health essentials to your loved ones in Nigeria.",
      "/buy-from-abroad",
    ),
  }),
  component: BuyFromAbroadPage,
});

function BuyFromAbroadPage() {
  return (
    <>
      <StoreHeader />
      <main className="min-h-[70vh] bg-slate-50 px-4 py-10 sm:py-16">
        <section className="mx-auto max-w-4xl rounded-3xl bg-white p-6 shadow-sm sm:p-12">
          <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-primary">
            <ArrowLeft size={17} /> Back to shop
          </Link>
          <div className="mt-8 flex size-14 items-center justify-center rounded-2xl bg-blue-50 text-primary">
            <Globe2 size={28} />
          </div>
          <p className="mt-6 text-xs font-bold tracking-[.18em] text-primary">FOR FAMILY ABROAD</p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900 sm:text-4xl">Send care to Nigeria.</h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600">
            Shop from abroad and have your order delivered to loved ones in Nigeria.
          </p>
          <ol className="mt-8 grid gap-4 sm:grid-cols-3">
            {["Choose your products", "Enter their Nigeria delivery address", "Select ordering from abroad at checkout"].map((step, index) => (
              <li key={step} className="rounded-2xl border border-slate-200 p-4">
                <span className="flex size-8 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">{index + 1}</span>
                <p className="mt-3 text-sm font-semibold leading-6 text-slate-800">{step}</p>
              </li>
            ))}
          </ol>
          <Button asChild className="mt-8 h-12 rounded-lg px-6 font-bold">
            <Link to="/shop" search={{ category: "All", q: "", deals: false, subcategory: "" }}>Shop products <ArrowRight size={18} /></Link>
          </Button>
        </section>
      </main>
    </>
  );
}
