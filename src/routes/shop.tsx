import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PharmacyStorefront, type CatalogRequest } from "@/components/pharmacy-storefront";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/shop")({
  validateSearch: (search: Record<string, unknown>) => ({
    category: typeof search["category"] === "string" ? search["category"] : "All",
    q: typeof search["q"] === "string" ? search["q"] : "",
    deals: search["deals"] === true || search["deals"] === "true",
    subcategory: typeof search["subcategory"] === "string" ? search["subcategory"] : "",
  }),
  head: () => ({
    meta: pageMeta(
      "Shop Medicines & Health Products | ReliefPoint",
      "Browse medicines, vitamins, skincare and health essentials from ReliefPoint Pharmacy in Nigeria.",
      "/shop",
    ),
  }),
  component: ShopPage,
});

function ShopPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/shop" });
  const openCatalog = (request: CatalogRequest) =>
    navigate({
      search: {
        category: request.category ?? search.category,
        q: request.query ?? "",
        deals: request.dealsOnly ?? false,
        subcategory: request.subcategory ?? "",
      },
    });

  return (
    <PharmacyStorefront
      key={`${search.category}:${search.subcategory}:${search.q}:${search.deals}`}
      design="flagship"
      catalogOnly
      initialCategory={search.category}
      initialQuery={search.q}
      initialDealsOnly={search.deals}
      initialSubcategory={search.subcategory}
      onOpenCatalog={openCatalog}
    />
  );
}
