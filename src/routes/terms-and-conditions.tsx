import { createFileRoute } from "@tanstack/react-router";
import { BusinessPage } from "@/components/business-page";
import { loadContent } from "@/lib/public-data";
import { pageMeta } from "@/lib/seo";
export const Route = createFileRoute("/terms-and-conditions")({
  loader: () => loadContent({ data: { kind: "settings" } }),
  head: () => ({
    meta: pageMeta(
      "Terms & Conditions | ReliefPoint Pharmacy",
      "Review the terms for using the ReliefPoint Pharmacy website, accounts, services and online orders.",
      "/terms-and-conditions",
    ),
  }),
  component: Page,
});
function Page() {
  const data = Route.useLoaderData();
  return <BusinessPage kind="terms-and-conditions" settings={data.settings ?? {}} />;
}
