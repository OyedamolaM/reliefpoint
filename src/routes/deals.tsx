import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PharmacyStorefront, type CatalogRequest } from "@/components/pharmacy-storefront";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/deals")({
  validateSearch: (search: Record<string, unknown>) => ({
    category: typeof search["category"] === "string" ? search["category"] : "All",
    q: typeof search["q"] === "string" ? search["q"] : "",
    subcategory: typeof search["subcategory"] === "string" ? search["subcategory"] : "",
  }),
  head: () => ({
    meta: pageMeta(
      "Discount Deals on Medicines & Health Products | ReliefPoint",
      "Browse current discounts and promotional prices on medicines, vitamins, skincare and health essentials at ReliefPoint Pharmacy.",
      "/deals",
    ),
  }),
  component: DealsPage,
});

function DealsPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/deals" });
  const openCatalog = (request: CatalogRequest) =>
    navigate({
      search: {
        category: request.category ?? search.category,
        q: request.query ?? "",
        subcategory: request.subcategory ?? "",
      },
    });

  return (
    <PharmacyStorefront
      key={`${search.category}:${search.subcategory}:${search.q}`}
      design="flagship"
      catalogOnly
      initialCategory={search.category}
      initialQuery={search.q}
      initialSubcategory={search.subcategory}
      initialDealsOnly
      onOpenCatalog={openCatalog}
    />
  );
}
