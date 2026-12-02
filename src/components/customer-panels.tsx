import { useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Eye,
  EyeOff,
  UserRound,
  Upload,
  MapPin,
  PackageSearch,
  MessageCircle,
  HeartHandshake,
  LogOut,
  ShieldCheck,
  Camera,
  FileText,
  CheckCircle2,
  X,
  LoaderCircle,
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { AuthForm } from "./account-page";
import { api, send, notifyError } from "@/lib/api";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";
import { useAccount } from "./auth-provider";
import { Button } from "@/components/ui/button";
import { nigerianStates, whatsapp } from "@/lib/commerce";
import { uploadFile } from "@/lib/upload";

export type CustomerPanel =
  "account" | "signup" | "prescription" | "tracking" | "stores" | "service" | "loyalty";
export type ShoppingProfile = { name: string; email: string };
export function CustomerPanels({
  panel,
  onClose,
  profile,
  onProfile,
  initialService,
}: {
  panel: CustomerPanel | null;
  onClose: () => void;
  profile: ShoppingProfile | null;
  onProfile: (profile: ShoppingProfile | null) => void;
  initialService?: string | undefined;
}) {
  return (
    <Dialog
      open={!!panel}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className={`max-h-[92dvh] w-[calc(100%-2rem)] ${panel === "prescription" ? "max-w-xl" : panel === "service" ? "max-w-4xl" : "max-w-lg"} overflow-y-auto rounded-2xl border-slate-200 bg-white p-6 shadow-2xl sm:p-8`}
      >
        {panel === "account" || panel === "signup" ? (
          <AccountDialog
            key={panel}
            initialMode={panel === "signup" ? "signup" : "signin"}
            onClose={onClose}
          />
        ) : panel === "prescription" ? (
          <PrescriptionPanel />
        ) : panel === "tracking" ? (
          <TrackingPanel />
        ) : panel === "stores" ? (
          <StorePanel />
        ) : panel === "service" ? (
          <ServicePanel key={initialService ?? "default"} initialService={initialService} />
        ) : panel === "loyalty" ? (
          <LoyaltyPanel />
        ) : /*
          <>
            <HeartHandshake className="size-10 text-brand" />
            <DialogTitle className="text-2xl font-bold">Care that gives back.</DialogTitle>
            <DialogDescription>ReliefPoints · our customer loyalty programme</DialogDescription>
            <p className="text-sm leading-7">
              We’re preparing a loyalty programme that rewards your everyday care. Membership and
              rewards will be available when customer accounts are connected.
            </p>
            <Button asChild>
              <a
                href={whatsapp(
                  "Hello ReliefPoint, please tell me more about your loyalty programme.",
                )}
                target="_blank"
                rel="noreferrer"
              >
                Ask about ReliefPoints
              </a>
            </Button>
          </> */
        null}
      </DialogContent>
    </Dialog>
  );
}
function LoyaltyPanel() {
  const account = useAccount();
  const loyalty = useQuery({
    queryKey: ["private", "loyalty", account.user?.id],
    queryFn: () =>
      api<{
        enabled: boolean;
        balance: number;
        rows: { id: string; points: number; reason: string; created_at: string }[];
      }>("customer/loyalty"),
    enabled: !!account.user,
    retry: false,
  });
  return (
    <div className="space-y-4">
      <HeartHandshake className="size-10 text-brand" />
      <DialogTitle className="text-2xl font-bold">Loyalty points</DialogTitle>
      <DialogDescription>
        Earn points on eligible paid orders and use them for a discount.
      </DialogDescription>
      {!account.user ? (
        <p className="rounded-xl bg-slate-50 p-4 text-sm">Sign in to see and use your points.</p>
      ) : loyalty.isLoading ? (
        <p>Loading points…</p>
      ) : loyalty.error ? (
        <p className="text-sm text-red-700">Your points could not be loaded. Please try again.</p>
      ) : (
        <>
          <div className="rounded-2xl bg-blue-50 p-5">
            <p className="text-sm text-slate-600">Available points</p>
            <p className="text-3xl font-bold text-brand">{loyalty.data?.balance ?? 0}</p>
            {!loyalty.data?.enabled && (
              <p className="mt-2 text-sm text-slate-600">The programme is currently paused.</p>
            )}
          </div>
          <h3 className="font-bold">Points activity</h3>
          {loyalty.data?.rows.length ? (
            <ul className="max-h-64 divide-y overflow-y-auto rounded-xl border">
              {loyalty.data.rows.map((row) => (
                <li key={row.id} className="flex justify-between gap-3 p-3 text-sm">
                  <span>
                    {row.reason}
                    <span className="block text-xs text-slate-500">
                      {new Date(row.created_at).toLocaleDateString()}
                    </span>
                  </span>
                  <strong className={row.points > 0 ? "text-emerald-700" : "text-slate-700"}>
                    {row.points > 0 ? "+" : ""}
                    {row.points}
                  </strong>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">No points activity yet.</p>
          )}
        </>
      )}
    </div>
  );
}

function AccountDialog({
  onClose,
  initialMode,
}: {
  onClose: () => void;
  initialMode: "signin" | "signup";
}) {
  const account = useAccount();
  return (
    <>
      <DialogTitle className="sr-only">Your account</DialogTitle>
      <DialogDescription className="sr-only">Manage your ReliefPoint account</DialogDescription>
      {account.user ? (
        <div className="space-y-5">
          <h2 className="text-2xl font-bold">Hello, {account.user.name || "there"}</h2>
          <p>{account.user.email}</p>
          <Button asChild>
            <Link to="/account" onClick={onClose}>
              Orders & account
            </Link>
          </Button>
          {account.user.roles.length > 0 && (
            <Link
              to="/admin"
              onClick={onClose}
              className="block rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-semibold text-brand hover:bg-blue-50"
            >
              Administration
            </Link>
          )}
          <button
            className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            onClick={() =>
              void account
                .logout()
                .then(() => toast.success("You’ve been signed out."))
                .catch(notifyError)
            }
          >
            Sign out
          </button>
        </div>
      ) : (
        <AuthForm initialMode={initialMode} />
      )}
    </>
  );
}
function PrescriptionPanel() {
  const account = useAccount();
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [details, setDetails] = useState({
    name: account.user?.name ?? "",
    email: account.user?.email ?? "",
    phone: "",
    product_name: "",
    request_description: "",
  });
  const chooseFile = (selected?: File) => {
    setError("");
    if (!selected) return;
    if (!["application/pdf", "image/jpeg", "image/png"].includes(selected.type)) {
      setError("Choose a PDF, JPEG or PNG file.");
      return;
    }
    if (selected.size > 5 * 1024 * 1024) {
      setError("Choose a file smaller than 5 MB.");
      return;
    }
    setFile(selected);
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!file) {
      setError("Attach a photo or PDF of your prescription to continue.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await uploadFile("prescription_request", file, undefined, undefined, details);
      setSubmitted(true);
    } catch (cause) {
      setError(notifyError(cause));
    } finally {
      setBusy(false);
    }
  };
  if (submitted)
    return (
      <div className="space-y-5 py-2 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-emerald-50 text-emerald-700">
          <CheckCircle2 className="size-8" />
        </span>
        <DialogTitle className="text-2xl font-bold">Prescription sent</DialogTitle>
        <DialogDescription className="text-base leading-7">
          Our pharmacy team has received your prescription and request. A pharmacist will review it
          and contact you using the details you provided.
        </DialogDescription>
        <p className="text-sm text-slate-500">
          You don’t need to add a product or place an order yet.
        </p>
        <Button asChild>
          <a
            href={whatsapp("Hello ReliefPoint, I just sent a prescription request and need help.")}
            target="_blank"
            rel="noreferrer"
          >
            Contact the pharmacy
          </a>
        </Button>
      </div>
    );
  return (
    <>
      <Upload className="size-9 text-brand" />
      <DialogTitle className="text-2xl font-bold">Send us your prescription</DialogTitle>
      <DialogDescription className="leading-6">
        You can send it even if you haven’t chosen a product. A pharmacist will review it and
        contact you about what you need.
      </DialogDescription>
      <form className="mt-2 space-y-4" onSubmit={(event) => void submit(event)}>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm font-semibold">
            Full name
            <input
              required
              autoComplete="name"
              maxLength={100}
              value={details.name}
              onChange={(event) => setDetails({ ...details, name: event.target.value })}
              className="h-12 w-full rounded-xl border border-slate-200 px-3 font-normal outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </label>
          <label className="space-y-1.5 text-sm font-semibold">
            Phone number
            <input
              required
              type="tel"
              autoComplete="tel"
              maxLength={30}
              value={details.phone}
              onChange={(event) => setDetails({ ...details, phone: event.target.value })}
              className="h-12 w-full rounded-xl border border-slate-200 px-3 font-normal outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </label>
        </div>
        <label className="block space-y-1.5 text-sm font-semibold">
          Email address
          <input
            required
            type="email"
            autoComplete="email"
            maxLength={180}
            value={details.email}
            onChange={(event) => setDetails({ ...details, email: event.target.value })}
            className="h-12 w-full rounded-xl border border-slate-200 px-3 font-normal outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
          />
        </label>
        <label className="block space-y-1.5 text-sm font-semibold">
          Medicine or product name{" "}
          <span className="font-normal text-slate-500">(if you know it)</span>
          <input
            maxLength={150}
            value={details.product_name}
            onChange={(event) => setDetails({ ...details, product_name: event.target.value })}
            placeholder="You can leave this blank if you’re not sure"
            className="h-12 w-full rounded-xl border border-slate-200 px-3 font-normal outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
          />
        </label>
        <label className="block space-y-1.5 text-sm font-semibold">
          What would you like help with?
          <textarea
            required
            minLength={5}
            maxLength={1500}
            rows={3}
            value={details.request_description}
            onChange={(event) =>
              setDetails({ ...details, request_description: event.target.value })
            }
            placeholder="Add the strength, how many you need, or any questions for the pharmacist."
            className="w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
          />
        </label>
        <input
          ref={fileInput}
          className="sr-only"
          type="file"
          accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png"
          onChange={(event) => {
            chooseFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <input
          ref={cameraInput}
          className="sr-only"
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(event) => {
            chooseFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <div className="rounded-2xl border-2 border-dashed border-brand/25 bg-slate-50 p-4">
          <div className="flex min-h-16 items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white text-brand shadow-sm">
              <FileText className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">Prescription photo or PDF</p>
              <p className="truncate text-sm text-slate-500">
                {file ? file.name : "Clear photo or PDF · up to 5 MB"}
              </p>
            </div>
            {file && (
              <button
                type="button"
                aria-label="Remove prescription"
                className="grid size-9 place-items-center rounded-full hover:bg-white"
                onClick={() => setFile(null)}
              >
                <X className="size-4" />
              </button>
            )}
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              className="action-button flex min-h-11 items-center justify-center gap-2"
              onClick={() => fileInput.current?.click()}
            >
              <Upload className="size-4" />
              {file ? "Choose another file" : "Choose a file"}
            </button>
            <button
              type="button"
              className="flex min-h-11 items-center justify-center gap-2 rounded-xl border bg-white px-4 font-semibold hover:bg-slate-50"
              onClick={() => cameraInput.current?.click()}
            >
              <Camera className="size-4" />
              Take a photo
            </button>
          </div>
        </div>
        <p className="text-xs leading-5 text-slate-500">
          Your prescription is stored securely and can only be viewed by authorised pharmacy staff.
        </p>
        {error && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm font-medium text-red-700">
            {error}
          </p>
        )}
        <Button className="h-12 w-full font-bold" disabled={busy} type="submit">
          {busy ? (
            <>
              <LoaderCircle className="mr-2 size-4 animate-spin" />
              Sending securely…
            </>
          ) : (
            "Send prescription"
          )}
        </Button>
      </form>
    </>
  );
}
function TrackingPanel() {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <>
      <PackageSearch className="size-10 text-brand" />
      <DialogTitle className="text-2xl font-bold">Track your order</DialogTitle>
      <DialogDescription>
        We?ll email a secure link to the address used at checkout.
      </DialogDescription>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            const result = await send<{ message: string }>(
              "customer/tracking",
              Object.fromEntries(new FormData(e.currentTarget)),
            );
            setMessage(result.message);
            toast.success(result.message);
          } catch (error) {
            setMessage(notifyError(error));
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="block text-sm font-semibold">
          Order reference
          <input className="commerce-input mt-2" name="reference" required minLength={4} />
        </label>
        <label className="block text-sm font-semibold">
          Checkout email
          <input className="commerce-input mt-2" name="email" type="email" required />
        </label>
        <Button className="w-full" disabled={busy}>
          {busy ? "Sending?" : "Email tracking link"}
        </Button>
      </form>
      {message && (
        <p role="status" className="rounded-lg bg-secondary p-3 text-sm">
          {message}
        </p>
      )}
    </>
  );
}
function StorePanel() {
  const [location, setLocation] = useState("");
  return (
    <>
      <MapPin className="size-10 text-brand" />
      <DialogTitle className="text-2xl font-bold">Find care near you</DialogTitle>
      <DialogDescription>Ask our team about your nearest ReliefPoint location.</DialogDescription>
      <label className="block text-sm font-semibold">
        Your city or neighbourhood
        <input
          className="commerce-input mt-1"
          value={location}
          maxLength={100}
          placeholder="e.g. Lekki, Lagos"
          onChange={(e) => setLocation(e.target.value)}
        />
      </label>
      <p className="text-sm leading-6 text-muted-foreground">
        Contact us for location details, opening hours and available services before visiting.
      </p>
      <Button asChild>
        <a
          href={whatsapp(
            `Hello ReliefPoint, please share your nearest location and opening hours${location.trim() ? ` near ${location.trim()}` : ""}.`,
          )}
          target="_blank"
          rel="noreferrer"
        >
          Ask for a nearby location
        </a>
      </Button>
      <a className="text-center text-sm font-semibold" href="tel:+2347065899908">
        Call +234 706 589 9908
      </a>
    </>
  );
}
function ServicePanel({ initialService }: { initialService?: string | undefined }) {
  const [service, setService] = useState(initialService ?? "Speak to a doctor");
  const [date, setDate] = useState("");
  const [state, setState] = useState("Lagos");
  const [booking, setBooking] = useState(false);
  const [consultationNote, setConsultationNote] = useState("");
  const [bookingFor, setBookingFor] = useState("Self");
  const [vaccineName, setVaccineName] = useState("");
  const [vaccinePhone, setVaccinePhone] = useState("");
  const [vaccineEmail, setVaccineEmail] = useState("");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [vaccineGender, setVaccineGender] = useState("");
  const [vaccineAgeRange, setVaccineAgeRange] = useState("");
  const [vaccineTime, setVaccineTime] = useState("");
  const [vaccineLocation, setVaccineLocation] = useState("");
  const [vaccineCategory, setVaccineCategory] = useState("");
  const [vaccineAllergy, setVaccineAllergy] = useState("");
  const [vaccineConsent, setVaccineConsent] = useState(false);
  const localToday = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
  const vaccinationRequest = service === "Vaccination enquiry";
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBooking(true);
  }
  const vaccinationMessage = `Hello ReliefPoint, I would like to request a vaccination appointment.\nBooking for: ${bookingFor}\nPerson receiving vaccine: ${vaccineName}\nPhone: ${vaccinePhone}\nEmail: ${vaccineEmail}\nEmergency contact: ${emergencyContact || "Not provided"}\nGender: ${vaccineGender}\nAge range: ${vaccineAgeRange}\nPreferred date: ${date}\nPreferred time: ${vaccineTime}\nLocation: ${vaccineLocation}\nVaccine requested: ${vaccineCategory}\nAllergies: ${vaccineAllergy}\nPlease confirm availability, suitability and next steps.`;
  return (
    <>
      <MessageCircle className="size-10 text-brand" />
      <DialogTitle className="text-2xl font-bold">
        {vaccinationRequest ? "Vaccination request" : "A little more personal care"}
      </DialogTitle>
      <DialogDescription>
        {vaccinationRequest
          ? "Tell us who the vaccination is for and which vaccine you want to ask about. Our team will confirm availability."
          : "Share what you need and send your request directly to our care team on WhatsApp."}
      </DialogDescription>
      <form className="space-y-4" onSubmit={(e) => void submit(e)}>
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-800">
          {service}
        </div>
        <label className="block text-sm font-semibold">
          What would you like help with?
          <textarea
            className="commerce-input mt-1 min-h-24"
            maxLength={1000}
            value={consultationNote}
            onChange={(e) => setConsultationNote(e.target.value)}
            placeholder="Add a brief topic, or leave this blank."
          />
        </label>
        {vaccinationRequest && (
          <>
            <fieldset className="space-y-2 text-sm">
              <legend className="font-semibold">Who are you booking for? *</legend>
              <div className="flex gap-6">
                {["Self", "Other"].map((option) => (
                  <label key={option} className="inline-flex items-center gap-2 font-normal">
                    <input
                      type="radio"
                      name="vaccine-booking-for"
                      required
                      checked={bookingFor === option}
                      onChange={() => setBookingFor(option)}
                    />
                    {option}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="block text-sm font-semibold">
              Full name of person receiving vaccine *
              <input
                className="commerce-input mt-1"
                required
                maxLength={120}
                value={vaccineName}
                onChange={(e) => setVaccineName(e.target.value)}
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-semibold">
                Phone number *
                <input
                  className="commerce-input mt-1"
                  type="tel"
                  required
                  maxLength={40}
                  value={vaccinePhone}
                  onChange={(e) => setVaccinePhone(e.target.value)}
                />
              </label>
              <label className="block text-sm font-semibold">
                Email *
                <input
                  className="commerce-input mt-1"
                  type="email"
                  required
                  maxLength={180}
                  value={vaccineEmail}
                  onChange={(e) => setVaccineEmail(e.target.value)}
                />
              </label>
            </div>
            <label className="block text-sm font-semibold">
              Emergency contact (name and phone)
              <input
                className="commerce-input mt-1"
                maxLength={180}
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-semibold">
                Gender *
                <select
                  className="commerce-input mt-1"
                  required
                  value={vaccineGender}
                  onChange={(e) => setVaccineGender(e.target.value)}
                >
                  <option value="">Select gender</option>
                  <option>Female</option>
                  <option>Male</option>
                  <option>Prefer not to say</option>
                </select>
              </label>
              <label className="block text-sm font-semibold">
                Age range *
                <select
                  className="commerce-input mt-1"
                  required
                  value={vaccineAgeRange}
                  onChange={(e) => setVaccineAgeRange(e.target.value)}
                >
                  <option value="">Select age range</option>
                  <option>Under 2</option>
                  <option>2-5</option>
                  <option>6-12</option>
                  <option>13-17</option>
                  <option>18-49</option>
                  <option>50 or older</option>
                </select>
              </label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-semibold">
                Preferred date *
                <input
                  className="commerce-input mt-1"
                  type="date"
                  required
                  min={localToday}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </label>
              <label className="block text-sm font-semibold">
                Preferred time window *
                <select
                  className="commerce-input mt-1"
                  required
                  value={vaccineTime}
                  onChange={(e) => setVaccineTime(e.target.value)}
                >
                  <option value="">Select time</option>
                  <option>Morning</option>
                  <option>Afternoon</option>
                  <option>Evening</option>
                </select>
              </label>
            </div>
            <label className="block text-sm font-semibold">
              Location (city / area) *
              <input
                className="commerce-input mt-1"
                required
                maxLength={160}
                value={vaccineLocation}
                onChange={(e) => setVaccineLocation(e.target.value)}
                placeholder="e.g. Ikeja, Lagos"
              />
            </label>
            <label className="block text-sm font-semibold">
              What vaccine would you like to ask about? *
              <select
                className="commerce-input mt-1"
                required
                value={vaccineCategory}
                onChange={(e) => setVaccineCategory(e.target.value)}
              >
                <option value="">Select vaccine</option>
                {[
                  "Rabies",
                  "Typhoid",
                  "Hepatitis A",
                  "Hepatitis B",
                  "Cholera",
                  "Flu (influenza)",
                  "Gardasil 4 (HPV)",
                  "Gardasil 9 (HPV)",
                  "Tdap",
                  "Varicella",
                  "Meningitis",
                  "MMR",
                  "Cervarix (HPV)",
                  "Pneumococcal",
                  "Tetanus toxoid",
                  "Rabies immunoglobulin",
                  "Hepatitis B immunoglobulin",
                  "Hepatitis A paediatric",
                  "Other / not sure",
                ].map((vaccine) => (
                  <option key={vaccine}>{vaccine}</option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-semibold">
              Any allergies? *
              <select
                className="commerce-input mt-1"
                required
                value={vaccineAllergy}
                onChange={(e) => setVaccineAllergy(e.target.value)}
              >
                <option value="">Select option</option>
                <option>Yes</option>
                <option>No</option>
                <option>Not sure</option>
              </select>
            </label>
            <label className="flex items-start gap-2 text-xs leading-5 text-slate-600">
              <input
                type="checkbox"
                required
                checked={vaccineConsent}
                onChange={(e) => setVaccineConsent(e.target.checked)}
                className="mt-1"
              />
              <span>
                I agree to open WhatsApp and share these request details with ReliefPoint so the
                team can respond. Allergy information will be shared; discuss any allergy details
                and vaccine suitability directly with the healthcare professional.
              </span>
            </label>
            <p className="text-xs leading-5 text-muted-foreground">
              This is a request only. It is not a confirmed appointment or medical advice. Our team
              will confirm location, vaccine availability, suitability, fees and time.
            </p>
            <Button className="w-full" type="submit">
              Review vaccination request
            </Button>
          </>
        )}
        {!vaccinationRequest && (
          <>
            <label className="block text-sm font-semibold">
              Preferred date
              <input
                className="commerce-input mt-1"
                type="date"
                min={localToday}
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
            <label className="block text-sm font-semibold">
              State
              <select
                className="commerce-input mt-1"
                value={state}
                onChange={(e) => setState(e.target.value)}
              >
                {nigerianStates.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          </>
        )}
        {!vaccinationRequest && (
          <Button className="w-full" type="submit">
            Continue to WhatsApp
          </Button>
        )}
      </form>
      {booking && (
        <div role="status" className="space-y-3 rounded-xl bg-secondary p-4 text-sm leading-6">
          <p>
            {service} · {date} · {state}
          </p>
          <p>
            This is a request. Our team will follow up on WhatsApp to confirm availability and next
            steps.
          </p>
          <Button asChild className="w-full">
            <a
              href={whatsapp(
                vaccinationRequest
                  ? vaccinationMessage
                  : `Hello ReliefPoint, I'd like to ask about ${service}. ${consultationNote ? `I need help with: ${consultationNote}.` : ""} Preferred date: ${date || "Flexible"}. Location: ${state}. Please let me know the next steps.`,
              )}
              target="_blank"
              rel="noreferrer"
            >
              Send request on WhatsApp
            </a>
          </Button>
        </div>
      )}
      <p className="flex gap-2 text-xs leading-5 text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        For emergencies, contact local emergency services.
      </p>
    </>
  );
}
