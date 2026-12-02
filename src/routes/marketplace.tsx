import { createFileRoute } from "@tanstack/react-router";
import { PharmacyStorefront, type CatalogRequest } from "@/components/pharmacy-storefront";
import { useNavigate } from "@tanstack/react-router";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/marketplace")({
  head: () => ({
    meta: pageMeta(
      "Shop Pharmacy Essentials | ReliefPoint Nigeria",
      "Explore medicines, vitamins, skincare and health products from ReliefPoint Pharmacy. Delivery across Nigeria.",
      "/marketplace",
    ),
  }),
  component: MarketplacePage,
});
function MarketplacePage() {
  const navigate = useNavigate({ from: "/marketplace" });
  const openCatalog = (request: CatalogRequest) =>
    navigate({
      to: "/shop",
      search: {
        category: request.category ?? "All",
        q: request.query ?? "",
        deals: request.dealsOnly ?? false,
        subcategory: request.subcategory ?? "",
      },
    });
  return <PharmacyStorefront design="marketplace" onOpenCatalog={openCatalog} />;
}
