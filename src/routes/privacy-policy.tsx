import { createFileRoute } from "@tanstack/react-router";
import { BusinessPage } from "@/components/business-page";
import { loadContent } from "@/lib/public-data";
import { pageMeta } from "@/lib/seo";
export const Route = createFileRoute("/privacy-policy")({
  loader: () => loadContent({ data: { kind: "settings" } }),
  head: () => ({
    meta: pageMeta(
      "Privacy Policy | ReliefPoint Pharmacy",
      "Learn how ReliefPoint Pharmacy handles personal information submitted through our website and services.",
      "/privacy-policy",
    ),
  }),
  component: Page,
});
function Page() {
  const data = Route.useLoaderData();
  return <BusinessPage kind="privacy-policy" settings={data.settings ?? {}} />;
}
