import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, CalendarDays, ShieldCheck } from "lucide-react";
import { useCommerce } from "@/components/commerce-provider";
import { HomeHeroBanner } from "@/components/home-hero-banner";
import { Button } from "@/components/ui/button";
import { StoreHeader } from "@/components/pharmacy-storefront";
import { pageMeta } from "@/lib/seo";

const services = {
  "talk-to-a-doctor": {
    title: "Talk to a doctor",
    eyebrow: "ONLINE DOCTOR APPOINTMENTS",
    intro:
      "Speak with our care team on WhatsApp to ask about a private doctor consultation and arrange a suitable time.",
    action: "Request a doctor consultation",
    panel: "Talk to a Doctor",
    points: [
      "Share a preferred date and our team will confirm the next steps.",
      "For emergencies, contact local emergency services instead of using an online appointment.",
    ],
  },
  "laboratory-request": {
    title: "Laboratory request",
    eyebrow: "TEST REQUESTS",
    intro:
      "Ask our team about a test request, where it may be available, and how to prepare. A clinician can advise which tests are appropriate for you.",
    action: "Make a lab request",
    panel: "Request a Laboratory test",
    choices: [
      "Blood glucose test",
      "Cholesterol and lipid profile",
      "Malaria test",
      "Pregnancy test",
      "Urine test",
      "Full blood count",
      "Other / not sure",
    ],
    points: [
      "Blood glucose testing",
      "Cholesterol and lipid profile",
      "Malaria testing",
      "Pregnancy testing",
      "Other laboratory tests (tell us what was requested)",
    ],
  },
  "health-checks": {
    title: "Health checks",
    eyebrow: "PREVENTIVE CHECKS",
    intro:
      "Explore common checks and ask the team about availability. A check is not a diagnosis; a health professional can explain results and next steps.",
    action: "Ask about a health check",
    panel: "Request a Health Check",
    choices: [
      "Blood pressure check",
      "Blood glucose check",
      "Weight and BMI check",
      "Cholesterol check",
      "Malaria rapid test",
      "Other / not sure",
    ],
    points: [
      "Blood pressure",
      "Blood glucose",
      "Weight and body mass index (BMI)",
      "Cholesterol (lipid profile)",
      "Malaria rapid test (where available)",
    ],
  },
  vaccination: {
    title: "Vaccination",
    eyebrow: "VACCINE ENQUIRIES",
    intro:
      "Ask about vaccine availability and an appropriate appointment. The recommended vaccine and timing depend on age, health history, previous doses, and current guidance.",
    action: "Start vaccination request",
    panel: "Request Vaccination services",
    points: [
      "Rabies",
      "Typhoid",
      "Hepatitis A or B",
      "Cholera",
      "Seasonal influenza (flu)",
      "HPV vaccines (Gardasil 4, Gardasil 9, or Cervarix)",
      "Tdap or tetanus",
      "Varicella, meningitis, MMR, or pneumococcal vaccines",
      "Hepatitis A paediatric vaccine",
      "Rabies or hepatitis B immunoglobulin (where clinically indicated)",
    ],
  },
  "talk-to-a-pharmacist": {
    title: "Talk to a pharmacist",
    eyebrow: "PHARMACIST APPOINTMENTS",
    intro:
      "Chat with our pharmacy team on WhatsApp about medicines, how to use them, possible side effects, or a prescription question.",
    action: "Chat with a pharmacist",
    panel: "Talk to a Pharmacist",
    points: [
      "Share a preferred date and our team will confirm the next steps.",
      "A pharmacist consultation does not replace emergency care or a doctor’s diagnosis.",
    ],
  },
} as const;

export const Route = createFileRoute("/services/$service")({
  head: ({ params }) => {
    const service = services[params.service as keyof typeof services];
    const titles: Record<string, string> = {
      "talk-to-a-doctor": "Book an Online Doctor | ReliefPoint Pharmacy",
      "laboratory-request": "Request a Lab Test | ReliefPoint Pharmacy",
      "health-checks": "Health Checks in Nigeria | ReliefPoint Pharmacy",
      vaccination: "Vaccination Services | ReliefPoint Pharmacy",
      "talk-to-a-pharmacist": "Speak With a Pharmacist Online | ReliefPoint",
    };
    const descriptions: Record<string, string> = {
      "talk-to-a-doctor":
        "Contact ReliefPoint Pharmacy on WhatsApp to ask about a private doctor consultation.",
      "laboratory-request":
        "Ask ReliefPoint Pharmacy about common lab tests, availability and how to prepare.",
      "health-checks":
        "Explore blood pressure, glucose, weight and other health checks. Ask our team about local availability.",
      vaccination:
        "Browse vaccine options and ask ReliefPoint Pharmacy about availability, suitability and appointments.",
      "talk-to-a-pharmacist":
        "Chat with a ReliefPoint pharmacist on WhatsApp about medicines, doses and possible side effects.",
    };
    return {
      meta: pageMeta(
        titles[params.service] ?? `${service?.title ?? "Health service"} | ReliefPoint Pharmacy`,
        descriptions[params.service] ??
          service?.intro ??
          "Learn about ReliefPoint Pharmacy services.",
        `/services/${params.service}`,
      ),
    };
  },
  component: ServiceDetailPage,
});

function ServiceDetailPage() {
  const { service: slug } = Route.useParams();
  const shop = useCommerce();
  const service = services[slug as keyof typeof services];
  if (!service)
    return (
      <main className="mx-auto max-w-3xl px-5 py-20">
        <h1 className="text-3xl font-bold">Service not found</h1>
        <Link to="/" className="mt-5 inline-flex text-primary">
          Return home
        </Link>
      </main>
    );
  const choices = "choices" in service ? service.choices : undefined;
  const displayPoints: { label: string; value?: string }[] = choices
    ? choices.map((choice) => ({ label: choice, value: choice }))
    : service.points.map((point) => ({ label: point }));
  const heroTone =
    slug === "vaccination"
      ? 4
      : slug === "laboratory-request"
        ? 3
        : slug === "health-checks"
          ? 2
          : 1;
  const heroImage =
    slug === "laboratory-request"
      ? "https://www.apin.org.ng/assets/img/work/mg_8915-o5jm54dzc6mxtcn0oa7hxjiqhwjkk16dat5mtoeah4.jpg"
      : slug === "health-checks"
        ? "https://www.wateraid.org/ng/sites/g/files/jkxoof381/files/abigail-kure-officer-in-charge-koroko-phc-abuja-checking-the-vitals-of-a-patient.jpg"
      : slug === "talk-to-doctor" || slug === "talk-to-a-doctor" || slug === "talk-to-a-pharmacist"
        ? "/speak-to-pharmacist.webp"
        : "/buy-genuine-pharmacy.webp";
  const heroAlt =
    slug === "laboratory-request"
      ? "Laboratory workers handling blood samples for testing"
      : slug === "vaccination"
        ? "Healthcare professional holding medicine in a pharmacy"
        : slug === "health-checks"
          ? "Healthcare worker checking a patient's blood pressure at a clinic in Nigeria"
          : "Pharmacist ready to help with a medicine question";
  return (
    <>
      <StoreHeader />
      <main className="min-h-screen bg-slate-50">
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-primary"
          >
            <ArrowLeft size={17} /> Back to home
          </Link>
          <div className="mt-7 space-y-6">
            <HomeHeroBanner
              title={service.title}
              text={service.intro}
              image={heroImage}
              alt={heroAlt}
              label={service.eyebrow}
              tone={heroTone as 1 | 2 | 3 | 4}
              heading="h1"
              action={
                <Button
                  className="h-12 rounded-lg px-6 font-bold"
                  onClick={() => shop.openPanel("service", service.panel)}
                >
                  {service.action}
                  <ArrowRight size={18} />
                </Button>
              }
            />
            <section className="grid gap-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:grid-cols-[1fr_280px] sm:p-10">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  {slug === "health-checks"
                    ? "Checks you can ask about"
                    : slug === "vaccination"
                      ? "Vaccines you can ask about"
                      : slug === "laboratory-request"
                        ? "Common test requests"
                        : "What to expect"}
                </h2>
                <ul className="mt-5 space-y-3">
                  {displayPoints.map(({ label, value }) => (
                    <li
                      key={label}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 text-sm leading-6 text-slate-700"
                    >
                      <span className="flex gap-3">
                        <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-lime-100 text-green-800">
                          <ShieldCheck size={14} />
                        </span>
                        {label}
                      </span>
                      {value && (
                        <button
                          type="button"
                          onClick={() => shop.openPanel("service", `${service.panel}: ${value}`)}
                          className="shrink-0 font-semibold text-primary hover:underline"
                        >
                          Select
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
                {(slug === "health-checks" || slug === "vaccination") && (
                  <p className="mt-5 text-xs leading-5 text-slate-500">
                    Availability varies by location. Our team will confirm what is offered and any
                    fees before an appointment is arranged.
                  </p>
                )}
              </div>
              <aside className="rounded-2xl bg-slate-50 p-5">
                <div className="flex items-center gap-2 font-bold text-slate-900">
                  <CalendarDays size={18} className="text-primary" /> Need help now?
                </div>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Contact our team to ask about service availability and next steps.
                </p>
                <a
                  href="https://wa.me/2347065899908"
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex font-semibold text-blue-700 underline underline-offset-4 hover:text-blue-900"
                >
                  Chat on WhatsApp
                </a>
              </aside>
            </section>
          </div>
          <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {Object.entries(services)
              .filter(([key]) => key !== slug)
              .map(([key, item]) => (
                <Link
                  key={key}
                  to="/services/$service"
                  params={{ service: key }}
                  className="font-semibold text-slate-600 hover:text-primary"
                >
                  {item.title}
                </Link>
              ))}
          </div>
        </div>
      </main>
    </>
  );
}
