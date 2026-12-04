import { createServerFn } from "@tanstack/react-start";
export const loadCatalog = createServerFn({ method: "GET" }).handler(async () =>
  (await import("@/server/content")).catalog(),
);
export const loadStorefront = createServerFn({ method: "GET" }).handler(async () => {
  const [content, config] = await Promise.all([
    import("@/server/content"),
    import("@/server/config"),
  ]);
  const [catalogResult, businessResult, departmentsResult] = await Promise.allSettled([
    content.catalog(),
    content.publicContent("settings"),
    content.publicContent("categories"),
  ]);
  const catalog = catalogResult.status === "fulfilled" ? catalogResult.value : null;
  const business = businessResult.status === "fulfilled" ? businessResult.value : null;
  const departments = departmentsResult.status === "fulfilled" ? departmentsResult.value : null;
  return {
    products: catalog?.products ?? [],
    configured: catalog?.configured ?? config.configured(),
    page: catalog?.page ?? 0,
    more: catalog?.more ?? false,
    catalogUnavailable: catalogResult.status === "rejected",
    settings: business?.settings ?? {},
    categories: departments?.categories ?? [],
    categoryIcons: departments?.category_icons ?? {},
    categoryImages: departments?.category_images ?? {},
    navigationCategories: departments?.navigation_categories ?? [],
    subcategories: departments?.subcategories ?? {},
  };
});
export const loadContent = createServerFn({ method: "GET" })
  .validator((input: { kind: string; slug?: string }) => input)
  .handler(async ({ data }) =>
    (await import("@/server/content")).publicContent(data.kind, data.slug),
  );
