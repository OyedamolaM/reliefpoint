import { createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, ClipboardPlus } from "lucide-react";
import { useCommerce } from "@/components/commerce-provider";
import { Button } from "@/components/ui/button";
import { StoreHeader } from "@/components/pharmacy-storefront";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/request-prescription")({
  head: () => ({
    meta: pageMeta(
      "Request a Medicine in Nigeria | ReliefPoint Pharmacy",
      "Upload a prescription or request a hard-to-find medicine. Our pharmacy team will review your request and follow up.",
      "/request-prescription",
    ),
  }),
  component: RequestPrescriptionPage,
});

function RequestPrescriptionPage() {
  const shop = useCommerce();
  return (
    <>
      <StoreHeader />
      <main className="min-h-[70vh] bg-slate-50 px-4 py-10 sm:py-16">
        <section className="mx-auto max-w-4xl rounded-3xl bg-white p-6 shadow-sm sm:p-12">
          <a href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-primary">
            <ArrowLeft size={17} /> Back to shop
          </a>
          <div className="mt-8 flex size-14 items-center justify-center rounded-2xl bg-blue-50 text-primary">
            <ClipboardPlus size={28} />
          </div>
          <p className="mt-6 text-xs font-bold tracking-[.18em] text-primary">PRESCRIPTION SUPPORT</p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900 sm:text-4xl">Need help finding a medicine?</h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600">
            Upload your prescription and our pharmacy team will review your request and follow up.
          </p>
          <Button className="mt-8 h-12 rounded-lg px-6 font-bold" onClick={() => shop.openPanel("prescription")}>
            Upload prescription
          </Button>
        </section>
      </main>
    </>
  );
}
