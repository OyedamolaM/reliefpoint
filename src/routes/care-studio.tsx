import { createFileRoute } from "@tanstack/react-router";
import { PharmacyStorefront } from "@/components/pharmacy-storefront";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/care-studio")({
  head: () => ({
    meta: pageMeta(
      "Wellness & Skincare | ReliefPoint Pharmacy",
      "Explore skincare, wellness essentials and pharmacist support from ReliefPoint Pharmacy Nigeria.",
      "/care-studio",
    ),
  }),
  component: CareStudioPage,
});
function CareStudioPage() {
  return <PharmacyStorefront design="studio" />;
}
