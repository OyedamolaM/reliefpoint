import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Globe2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StoreHeader } from "@/components/pharmacy-storefront";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/buy-from-abroad")({
  head: () => ({
    meta: pageMeta(
      "Shop from Abroad | ReliefPoint Pharmacy",
      "Order medicines and health essentials for delivery to supported addresses in Nigeria and other configured countries.",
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
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-primary"
          >
            <ArrowLeft size={17} /> Back to shop
          </Link>
          <div className="mt-8 flex size-14 items-center justify-center rounded-2xl bg-blue-50 text-primary">
            <Globe2 size={28} />
          </div>
          <h1 className="mt-2 text-3xl font-bold text-slate-900 sm:text-4xl">Shop from abroad.</h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600">
            Pay from abroad and send your order to a recipient in a delivery area ReliefPoint has
            enabled. Destinations outside Nigeria appear only when they are configured at checkout.
          </p>
          <ol className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              "Choose your products",
              "Select a delivery country, then a configured state and area",
              "Enter your details and the recipient’s delivery details, then pay securely through Paystack",
            ].map((step, index) => (
              <li key={step} className="rounded-2xl border border-slate-200 p-4">
                <span className="flex size-8 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">
                  {index + 1}
                </span>
                <p className="mt-3 text-sm font-semibold leading-6 text-slate-800">{step}</p>
              </li>
            ))}
          </ol>
          <Button asChild className="mt-8 h-12 rounded-lg px-6 font-bold">
            <Link to="/shop" search={{ category: "All", q: "", deals: false, subcategory: "" }}>
              Shop products <ArrowRight size={18} />
            </Link>
          </Button>
        </section>
      </main>
    </>
  );
}
