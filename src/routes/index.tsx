import { createFileRoute } from "@tanstack/react-router";
import { PharmacyStorefront, type CatalogRequest } from "@/components/pharmacy-storefront";
import { useNavigate } from "@tanstack/react-router";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: pageMeta(
      "ReliefPoint Pharmacy | A little more care, every day",
      "Everyday wellness, personal care and pharmacy essentials in Nigeria. Discover ReliefPoint Pharmacy and chat with our pharmacy team.",
      "/",
    ),
  }),
  component: Storefront,
});
function Storefront() {
  const navigate = useNavigate({ from: "/" });
  const openCatalog = (request: CatalogRequest) =>
    navigate({
      to: "/shop",
      search: {
        category: request.category ?? "All",
        q: request.query ?? "",
        deals: request.dealsOnly ?? false,
      },
    });
  return <PharmacyStorefront design="flagship" onOpenCatalog={openCatalog} />;
}
