import { createFileRoute } from "@tanstack/react-router";
import { PharmacyStorefront, type CatalogRequest } from "@/components/pharmacy-storefront";
import { useNavigate } from "@tanstack/react-router";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: pageMeta(
      "Genuine Medicines Online in Nigeria | ReliefPoint",
      "Shop medicines, vitamins, skincare and health essentials online. ReliefPoint Pharmacy delivers across Nigeria and helps families abroad send care home.",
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
        subcategory: request.subcategory ?? "",
      },
    });
  return (
    <PharmacyStorefront
      design="flagship"
      onOpenCatalog={openCatalog}
      onOpenDeals={() => navigate({ to: "/deals", search: { category: "All", q: "", subcategory: "" } })}
    />
  );
}
