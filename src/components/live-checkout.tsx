import { SectionLoading } from "./section-loading";
import { uploadFile } from "@/lib/upload";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { api, send, notifyError } from "@/lib/api";
import { estimatePaystackFee, type Quote, type ShippingZone, type CheckoutInput } from "@/lib/contracts";
import { formatNaira, whatsapp, type CartItem } from "@/lib/commerce";
import { deliveryState } from "@/lib/nigeria";
import { useAccount } from "./auth-provider";
import { Field } from "./account-page";
import { useDeliveryDraft } from "@/hooks/use-delivery-draft";
import { loadCheckoutFlowDraft, saveCheckoutFlowDraft } from "@/lib/checkout-flow-draft";
import { checkoutSchema } from "@/lib/contracts";
import { openPaystackPopup } from "@/lib/paystack-popup";
import { Camera, FileText, ImagePlus, Upload, X } from "lucide-react";
import {
  clearPrescriptionDraft,
  loadPrescriptionDraft,
  savePrescriptionDraft,
} from "@/lib/prescription-draft";
export function LiveCheckout({
  cart,
  onBack,
  activeStep,
  onStepChange,
  onReadyChange,
  onLockedChange,
  onBusyChange,
  resumeOrder,
}: {
  cart: CartItem[];
  onBack: () => void;
  activeStep?: 1 | 2 | 3;
  onStepChange?: (step: 1 | 2 | 3) => void;
  onReadyChange?: (ready: boolean) => void;
  onLockedChange?: (locked: boolean) => void;
  onBusyChange?: (busy: boolean) => void;
  resumeOrder?: { order: any; items: any[] } | null;
}) {
  const account = useAccount();
  const draftOwner = account.user?.id ?? "guest";
  const savedFlowDraft = loadCheckoutFlowDraft(draftOwner);
  const [fulfillment, setFulfillment] = useState<"delivery" | "pickup">(
    savedFlowDraft?.fulfillment ?? "delivery",
  );
  const [internationalBuyer, setInternationalBuyer] = useState(
    savedFlowDraft?.internationalBuyer ?? false,
  );
  const [payerIsRecipient, setPayerIsRecipient] = useState(
    savedFlowDraft?.payerIsRecipient ?? false,
  );
  const [payer, setPayer] = useState({
    name: savedFlowDraft?.payer.name ?? account.user?.name ?? "",
    email: savedFlowDraft?.payer.email ?? account.user?.email ?? "",
    phone: savedFlowDraft?.payer.phone ?? "",
  });
  const [localStep, setLocalStep] = useState<1 | 2 | 3>(1);
  const step = activeStep ?? localStep;
  const setStep = (next: 1 | 2 | 3) => {
    setLocalStep(next);
    onStepChange?.(next);
  };
  const [busy, setBusyValue] = useState(false);
  const setBusy = (value: boolean) => {
    setBusyValue(value);
    onBusyChange?.(value);
  };
  const draft = useDeliveryDraft(account);
  const { contact, setContact, state, setState, zone, setZone } = draft;
  const [file, setFile] = useState<File | null>(null);
  const prescriptionFileInput = useRef<HTMLInputElement>(null);
  const prescriptionCameraInput = useRef<HTMLInputElement>(null);
  const [promoCode, setPromoCode] = useState(savedFlowDraft?.promoCode ?? "");
  const [pointsToRedeem, setPointsToRedeem] = useState(savedFlowDraft?.pointsToRedeem ?? 0);
  const [quote, setQuote] = useState<Quote | null>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const [order, setOrder] = useState<{
    id: string;
    reference: string;
    public_reference?: string;
    needs_prescription: boolean;
  } | null>(null);
  const [error, setError] = useState("");
  const requestId = useRef(crypto.randomUUID());
  const [uploaded, setUploaded] = useState(false);
  const [paymentStarted, setPaymentStarted] = useState(false);
  const [paymentNotice, setPaymentNotice] = useState("");
  const [checkingPayment, setCheckingPayment] = useState(false);
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const prescriptionOwner = account.user?.id ?? "guest";
  const needsRx = cart.some((i) => i.product.prescription);
  const deliveryStep: 1 | 2 = needsRx ? 2 : 1;
  const paymentStep: 2 | 3 = needsRx ? 3 : 2;
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  useEffect(() => {
    if (!account.user) return;
    setPayer((current) => ({
      ...current,
      name: current.name || account.user!.name,
      email: current.email || account.user!.email,
    }));
  }, [account.user]);
  useEffect(() => {
    if (!resumeOrder) return;
    const saved = resumeOrder.order;
    const savedContact = saved.contact ?? {};
    const isInternationalBuyer = Boolean(savedContact.international_buyer || savedContact.payer);
    setContact({
      name: savedContact.name ?? "",
      email: savedContact.email ?? "",
      phone: savedContact.phone ?? "",
      address: savedContact.address ?? "",
      country: savedContact.country ?? saved.zone_snapshot?.country ?? "Nigeria",
      postal_code: savedContact.postal_code ?? "",
      note: savedContact.note ?? "",
    });
    setState(
      (savedContact.country ?? saved.zone_snapshot?.country ?? "Nigeria").toLowerCase() ===
        "nigeria"
        ? deliveryState(saved.zone_snapshot?.state ?? "")
        : (saved.zone_snapshot?.state ?? ""),
    );
    setZone(saved.zone_snapshot?.id ?? "");
    setPayer(
      savedContact.payer ?? {
        name: account.user?.name ?? "",
        email: savedContact.email ?? account.user?.email ?? "",
        phone: "",
      },
    );
    setInternationalBuyer(isInternationalBuyer);
    setPayerIsRecipient(
      isInternationalBuyer &&
        Boolean(savedContact.name && savedContact.phone) &&
        savedContact.name === savedContact.payer?.name &&
        savedContact.phone === savedContact.payer?.phone,
    );
    setFulfillment(saved.zone_snapshot?.fulfillment_method === "pickup" ? "pickup" : "delivery");
    setPromoCode(saved.promo_code ?? "");
    setPointsToRedeem(saved.loyalty_points_redeemed ?? 0);
    setOrder({
      id: saved.id,
      reference: saved.reference,
      public_reference: saved.public_reference,
      needs_prescription: Boolean(saved.needs_prescription),
    });
    setQuote({
      subtotal: Number(saved.subtotal),
      delivery: Number(saved.delivery),
      processing: Number(saved.processing),
      total: Number(saved.total),
      paystack_fee_payer: saved.paystack_fee_payer ?? "business",
      prescription: Boolean(saved.needs_prescription),
      eta: saved.zone_snapshot?.estimate ?? "",
      promo_code: saved.promo_code,
      promo_discount: Number(saved.promo_discount ?? 0),
      points_redeemed: Number(saved.loyalty_points_redeemed ?? 0),
      loyalty_discount: Number(saved.loyalty_discount ?? 0),
    });
    setUploaded(!saved.needs_prescription || saved.prescription_status !== "awaiting_upload");
    setPaymentStarted(false);
    setError("");
    setStep(saved.needs_prescription ? 3 : 2);
    onReadyChange?.(true);
    onLockedChange?.(false);
  }, [resumeOrder]);
  useEffect(() => {
    if (error && typeof errorRef.current?.scrollIntoView === "function")
      errorRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [error]);
  useEffect(() => {
    if (!needsRx) return;
    let current = true;
    void loadPrescriptionDraft(prescriptionOwner)
      .then((saved) => {
        if (current && saved) setFile(saved);
      })
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [needsRx, prescriptionOwner]);
  const zones = useQuery({
    queryKey: ["zones"],
    queryFn: () => api<{ zones: ShippingZone[] }>("zones"),
    staleTime: 60000,
    retry: false,
  });
  const addresses = useQuery({
    queryKey: ["private", "addresses", account.user?.id],
    queryFn: () => api<{ rows: any[] }>("customer/addresses"),
    enabled: !!account.user,
    retry: false,
  });
  const activeZones = zones.data?.zones.filter((z) => z.active !== false) ?? [];
  const pickupZones = activeZones.filter((z) => z.fulfillment_method === "pickup");
  const deliveryZones = activeZones.filter((z) => z.fulfillment_method !== "pickup");
  const pickup = fulfillment === "pickup" || pickupZones.some((z) => z.id === zone);
  const destinationCountries = [
    ...new Set(deliveryZones.map((z) => z.country || "Nigeria")),
  ].sort();
  const hasInternationalDestinations = destinationCountries.some(
    (country) => country.toLowerCase() !== "nigeria",
  );
  const needsDestinationCountryChoice =
    internationalBuyer && hasInternationalDestinations && !contact.country;
  const destinationCountry = needsDestinationCountryChoice
    ? ""
    : destinationCountries.some(
          (country) => country.toLowerCase() === (contact.country || "Nigeria").toLowerCase(),
        )
      ? contact.country || "Nigeria"
      : (destinationCountries.find((country) => country.toLowerCase() === "nigeria") ??
        destinationCountries[0] ??
        "Nigeria");
  const countryZones = deliveryZones.filter(
    (z) => (z.country || "Nigeria").toLowerCase() === destinationCountry.toLowerCase(),
  );
  const stateZones = countryZones
    .filter((z) =>
      destinationCountry.toLowerCase() === "nigeria"
        ? deliveryState(z.state) === state
        : z.state.toLowerCase() === state.toLowerCase(),
    )
    .sort((a, b) => `${a.lga} ${a.area}`.localeCompare(`${b.lga} ${b.area}`));
  const selectedZone = (pickup ? pickupZones : stateZones).find((z) => z.id === zone);
  const stateOptions =
    destinationCountry.toLowerCase() === "nigeria"
      ? [...new Set(countryZones.map((z) => deliveryState(z.state)))].sort()
      : [...new Set(countryZones.map((z) => z.state))].sort();
  const stateOptionKey = stateOptions.join("|");
  useEffect(() => {
    if (!zones.isSuccess || !state || stateOptions.includes(state)) return;
    setState("");
    setZone("");
  }, [zones.isSuccess, destinationCountry, state, stateOptionKey]);
  const selectPrescription = (selected: File | undefined) => {
    if (!selected) return;
    const supported = ["application/pdf", "image/jpeg", "image/png"].includes(selected.type);
    if (!supported) {
      setFile(null);
      setError("Choose a PDF, JPEG or PNG prescription.");
      toast.error("Choose a PDF, JPEG or PNG prescription.");
      return;
    }
    if (!selected.size || selected.size > 5 * 1024 * 1024) {
      setFile(null);
      setError("Choose a prescription up to 5 MB.");
      toast.error("Choose a prescription up to 5 MB.");
      return;
    }
    setFile(selected);
    setUploaded(false);
    setError("");
    void savePrescriptionDraft(prescriptionOwner, selected).catch(() => {
      toast.error(
        "We couldn’t save the prescription on this device. Keep this page open until it uploads.",
      );
    });
  };
  const basketKey = JSON.stringify(cart.map((i) => [i.product.id, i.quantity, i.product.price]));
  useEffect(() => {
    if (order) return;
    setQuote(null);
    onReadyChange?.(false);
  }, [basketKey, contact, state, zone, file, selectedZone?.id, internationalBuyer, payer]);
  useEffect(() => {
    if (!quote || order) return;
    let current = true;
    const timer = window.setTimeout(() => {
      void send<{ quote: Quote }>("checkout/quote", input())
        .then((result) => {
          if (current) {
            setQuote(result.quote);
            setError("");
          }
        })
        .catch((issue: unknown) => {
          if (current) setError(notifyError(issue));
        });
    }, 300);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [promoCode, pointsToRedeem]);
  useEffect(() => {
    if (order || resumeOrder) return;
    saveCheckoutFlowDraft(
      draftOwner,
      { payer, fulfillment, internationalBuyer, payerIsRecipient, promoCode, pointsToRedeem },
    );
  }, [
    draftOwner,
    payer,
    fulfillment,
    internationalBuyer,
    payerIsRecipient,
    promoCode,
    pointsToRedeem,
    order,
    resumeOrder,
  ]);
  useEffect(() => {
    if (step !== paymentStep || quote || order || !selectedZone) return;
    let current = true;
    void send<{ quote: Quote }>("checkout/quote", input())
      .then((result) => {
        if (!current) return;
        setQuote(result.quote);
        onReadyChange?.(true);
        setError("");
      })
      .catch((issue: unknown) => {
        if (current) setError(notifyError(issue));
      });
    return () => {
      current = false;
    };
  }, [
    step,
    paymentStep,
    quote,
    order,
    selectedZone?.id,
    basketKey,
    contact,
    state,
    payer,
    internationalBuyer,
    promoCode,
    pointsToRedeem,
  ]);
  useEffect(() => {
    onLockedChange?.(paymentStarted);
  }, [paymentStarted, onLockedChange]);
  const input = (): CheckoutInput => ({
    items: cart.map(({ product, quantity }) => ({ id: product.id, quantity })),
    contact: {
      ...contact,
      country: destinationCountry,
      email: internationalBuyer ? payer.email : contact.email,
      address: pickup ? "Pharmacy pickup" : contact.address,
    },
    international_buyer: internationalBuyer,
    ...(internationalBuyer ? { payer } : {}),
    zone_id: zone,
    request_id: requestId.current,
    promo_code: promoCode.trim(),
    points_to_redeem: pointsToRedeem,
  });
  const fail = (issue: unknown) => setError(notifyError(issue));
  const clearFieldError = (field: string) =>
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  const prescriptionUpload = needsRx ? (
    <section aria-labelledby="prescription-heading" className="space-y-2">
      <h3 id="prescription-heading" className="text-sm font-bold">
        Prescription
      </h3>
      <input
        ref={prescriptionFileInput}
        className="sr-only"
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
        aria-label="Choose prescription file"
        onChange={(e) => {
          selectPrescription(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={prescriptionCameraInput}
        className="sr-only"
        type="file"
        accept="image/*"
        capture="environment"
        aria-label="Take prescription photo"
        onChange={(e) => {
          selectPrescription(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <div className="w-full min-w-0 rounded-2xl border-2 border-dashed border-brand/25 bg-secondary/40 p-4 sm:p-5">
        {file ? (
          <div className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white text-brand shadow-sm">
              {file.type.startsWith("image/") ? (
                <ImagePlus className="size-5" />
              ) : (
                <FileText className="size-5" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{file.name}</p>
              <p className="text-xs text-muted-foreground">
                Prescription attached · {(file.size / (1024 * 1024)).toFixed(1)} MB
              </p>
            </div>
            <button
              type="button"
              className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-white hover:text-foreground"
              aria-label="Remove prescription"
              onClick={() => {
                setFile(null);
                setUploaded(false);
                void clearPrescriptionDraft(prescriptionOwner).catch(() => undefined);
              }}
            >
              <X className="size-4" />
            </button>
          </div>
        ) : (
          <div className="flex min-w-0 items-start gap-3 text-left">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white text-brand shadow-sm">
              <ImagePlus className="size-6" />
            </span>
            <div className="min-w-0 pt-0.5">
              <p className="font-semibold">Add your prescription</p>
              <p className="mt-1 text-sm leading-5 text-muted-foreground">
                Choose a file or take a clear photo of it.
              </p>
            </div>
          </div>
        )}
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            className="action-button flex min-h-11 items-center justify-center gap-2"
            onClick={() => prescriptionFileInput.current?.click()}
          >
            <Upload className="size-4" />
            {file ? "Choose another file" : "Choose a file"}
          </button>
          <button
            type="button"
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl border bg-white px-4 font-semibold text-foreground hover:bg-secondary"
            onClick={() => prescriptionCameraInput.current?.click()}
          >
            <Camera className="size-4" />
            Take a photo
          </button>
        </div>
        <p className="mt-3 text-center text-xs leading-5 text-muted-foreground">
          PDF, JPEG or PNG · Up to 5 MB. A pharmacist will review it before dispatch.
        </p>
      </div>
    </section>
  ) : null;
  const confirm = async () => {
    setPaymentStarted(true);
    setBusy(true);
    setError("");
    setPaymentNotice("");
    let current = order;
    try {
      if (!current) {
        const result = await send<{ order: NonNullable<typeof order>; quote: Quote }>(
          "checkout/start",
          input(),
        );
        if (!active.current) return;
        current = result.order;
        setOrder(current);
        setQuote(result.quote);
        if (quote && result.quote.total !== quote.total) {
          toast.info("Your checkout total has changed. Please review it before paying.");
          setPaymentStarted(false);
          onLockedChange?.(false);
          return;
        }
      }
      if (current.needs_prescription && !uploaded) {
        if (!file) {
          const message = "Select your prescription to continue.";
          setPaymentStarted(false);
          onLockedChange?.(false);
          setError(message);
          toast.error(message);
          return;
        }
        await uploadFile("prescription", file, current.id);
        if (!active.current) return;
        setUploaded(true);
        void clearPrescriptionDraft(prescriptionOwner).catch(() => undefined);
      }
      const result = await send<{ url: string; access_code?: string | null }>("payments/initialize", {
        id: current.id,
      });
      if (!active.current) return;
      if (!result.access_code) {
        window.location.assign(result.url);
        return;
      }
      await openPaystackPopup(result.access_code);
      if (!active.current) return;
      setPaymentStarted(false);
      onLockedChange?.(false);
      setPaymentNotice("Pay securely in the Paystack window. You can close it and continue here.");
    } catch (issue) {
      if (!active.current) return;
      setPaymentStarted(false);
      onLockedChange?.(false);
      fail(issue);
    } finally {
      setBusy(false);
    }
  };
  const checkPaymentStatus = async () => {
    if (!order) return;
    setCheckingPayment(true);
    try {
      const result = await send<{ status: string }>("customer/reconcile", { id: order.id });
      if (!active.current) return;
      if (result.status === "paid") {
        setPaymentConfirmed(true);
        setPaymentNotice("Payment confirmed. Your order is being prepared.");
        toast.success("Payment confirmed.");
      } else if (["failed", "abandoned", "reversed"].includes(result.status)) {
        setPaymentNotice("Payment wasn’t completed. Your checkout is saved; you can try again.");
      } else {
        setPaymentNotice("Payment is still being checked. Please wait before trying again.");
      }
    } catch (issue) {
      fail(issue);
    } finally {
      setCheckingPayment(false);
    }
  };
  return (
    <div className="w-full min-w-0 space-y-5 py-4">
      <h2 className="text-xl font-bold">
        {needsRx && step === 1
          ? "Add your prescription"
          : step === paymentStep
            ? "Review & pay"
            : "Contact & delivery"}
      </h2>
      {error && (
        <p
          ref={errorRef}
          role="alert"
          aria-live="assertive"
          className="w-full rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900"
        >
          {error}
        </p>
      )}
      {paymentNotice && (
        <p role="status" className="w-full rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-950">
          {paymentNotice}
        </p>
      )}
      {order && (
        <p className="rounded-lg bg-secondary p-3 text-sm">
          Checkout {order.public_reference ?? order.reference}{" "}
          <Link to="/orders/$id" params={{ id: order.id }} className="underline">
            View status
          </Link>
        </p>
      )}
      {needsRx && step === 1 ? (
        <div className="space-y-5">
          <p className="text-sm leading-6 text-muted-foreground">
            This item needs a prescription. Attach it now; our pharmacist will review it before
            dispatch.
          </p>
          {prescriptionUpload}
          <button
            type="button"
            className="action-button w-full disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!file}
            onClick={() => {
              setError("");
              setStep(deliveryStep);
            }}
          >
            Proceed
          </button>
          <button type="button" className="w-full underline" onClick={onBack}>
            Back to cart
          </button>
        </div>
      ) : step === deliveryStep ? (
        <form
          className="space-y-4"
          noValidate
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            setFieldErrors({});
            const errors: Record<string, string> = {};
            if (needsDestinationCountryChoice)
              errors["country"] = "Choose a delivery country first.";
            if (!selectedZone || zones.isError || zones.isPending) {
              const field = pickup ? "pickup" : "area";
              const message = zones.isPending
                ? "Delivery areas are still loading. Please try again in a moment."
                : zones.isError
                  ? "We couldn’t check delivery areas. Try loading them again."
                  : pickup
                    ? "Choose a pickup location to continue."
                    : "Choose a delivery area to continue.";
              errors[field] = message;
              if (!state) errors["state"] = "Choose your state.";
            }
            const validation = checkoutSchema.safeParse(input());
            if (!validation.success) {
              for (const issue of validation.error.issues) {
                const path = issue.path.join(".");
                const field = path.startsWith("contact.")
                  ? path.slice(8)
                  : path.startsWith("payer.")
                    ? path
                    : path === "zone_id"
                      ? pickup
                        ? "pickup"
                        : "area"
                      : "details";
                errors[field] ??=
                  field === "name"
                    ? "Enter your full name."
                    : field === "payer.name"
                      ? "Enter the payer’s name."
                      : field === "payer.email"
                        ? "Enter a valid payer email address."
                        : field === "payer.phone"
                          ? "Enter a valid payer phone number, including country code."
                          : field === "email"
                            ? "Enter a valid email address."
                            : field === "phone"
                              ? "Enter a valid phone number."
                              : field === "address"
                                ? "Enter a street address of at least 5 characters."
                                : "Check this detail and try again.";
              }
            }
            if (Object.keys(errors).length > 0) {
              const firstError =
                Object.values(errors)[0] ?? "Check your delivery details and try again.";
              setFieldErrors(errors);
              const message = "Some details need your attention. Check the fields marked below.";
              setError(message);
              toast.error(firstError, { id: "delivery-details" });
              return;
            }
            if (needsRx && !file) {
              setError("Select your prescription to continue.");
              toast.error("Select your prescription to continue.");
              return;
            }
            setBusy(true);
            try {
              const result = await send<{ quote: Quote }>("checkout/quote", input());
              if (!active.current) return;
              setQuote(result.quote);
              onReadyChange?.(true);
              setStep(paymentStep);
              setError("");
            } catch (issue) {
              fail(issue);
            } finally {
              setBusy(false);
            }
          }}
        >
          <fieldset disabled={busy || paymentStarted} className="min-w-0 space-y-4">
            <label className="flex items-start gap-2 rounded-xl border border-slate-200 p-3 text-sm font-medium">
              <input
                type="checkbox"
                className="mt-1 accent-brand"
                checked={internationalBuyer}
                onChange={(event) => {
                  setInternationalBuyer(event.target.checked);
                  if (!event.target.checked) setPayerIsRecipient(false);
                  if (event.target.checked) {
                    setFulfillment("delivery");
                    setZone("");
                    if (hasInternationalDestinations)
                      setContact((current) => ({ ...current, country: "", postal_code: "" }));
                  }
                  setFieldErrors({});
                  setError("");
                }}
              />
              I’m ordering from abroad
            </label>
            {internationalBuyer && (
              <div className="space-y-3 rounded-xl border border-blue-100 bg-blue-50/60 p-4">
                <p className="text-sm text-slate-600">
                  Enter your details as the payer and the recipient’s delivery details below.
                </p>
                {(["name", "email", "phone"] as const).map((key) => {
                  const message =
                    fieldErrors[`payer.${key}`] ??
                    (payerIsRecipient && (key === "name" || key === "phone")
                      ? fieldErrors[key]
                      : undefined);
                  return (
                    <div key={`payer-${key}`} className="space-y-1">
                      <Field
                        label={
                          { name: "Your name", email: "Your email", phone: "Your phone number" }[
                            key
                          ]
                        }
                        type={key === "email" ? "email" : key === "phone" ? "tel" : "text"}
                        required
                        value={payer[key]}
                        aria-invalid={!!message}
                        aria-describedby={message ? `checkout-payer-${key}-error` : undefined}
                        onChange={(event) => {
                          clearFieldError(`payer.${key}`);
                          if (payerIsRecipient && (key === "name" || key === "phone"))
                            clearFieldError(key);
                          setPayer((current) => ({ ...current, [key]: event.target.value }));
                          if (payerIsRecipient) {
                            setContact((current) => ({ ...current, [key]: event.target.value }));
                          }
                        }}
                        readOnly={key === "email" && !!account.user}
                      />
                      {message && (
                        <p
                          id={`checkout-payer-${key}-error`}
                          className="text-xs font-medium text-red-700"
                        >
                          {message}
                        </p>
                      )}
                    </div>
                  );
                })}
                <label className="flex items-start gap-2 text-sm font-medium text-slate-700">
                  <input
                    type="checkbox"
                    className="mt-1 accent-brand"
                    checked={payerIsRecipient}
                    onChange={(event) => {
                      const samePerson = event.target.checked;
                      setPayerIsRecipient(samePerson);
                      if (samePerson) {
                        clearFieldError("name");
                        clearFieldError("phone");
                        setContact((current) => ({
                          ...current,
                          name: payer.name,
                          phone: payer.phone,
                        }));
                      }
                    }}
                  />
                  I’m also the recipient
                </label>
              </div>
            )}
            {!pickup &&
            destinationCountry.toLowerCase() === "nigeria" &&
            addresses.data?.rows.length ? (
              <label className="block text-sm font-semibold">
                Saved address
                <select
                  className="commerce-input mt-2"
                  defaultValue=""
                  onChange={(e) => {
                    const selected = addresses.data.rows.find((a) => a.id === e.target.value);
                    if (selected) {
                      setContact((c) => ({
                        ...c,
                        name: selected.name,
                        phone: selected.phone,
                        address: selected.address,
                      }));
                      setState(deliveryState(selected.state));
                      setZone("");
                    }
                  }}
                >
                  <option value="">Select an address</option>
                  {addresses.data.rows.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.address}, {a.lga}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            {(["name", "email", "phone", "address"] as const)
              .filter(
                (key) => (!pickup || key !== "address") && (!internationalBuyer || key !== "email"),
              )
              .filter(
                (key) =>
                  !(internationalBuyer && payerIsRecipient && (key === "name" || key === "phone")),
              )
              .map((key) => (
                <div key={key} className="space-y-1">
                  <Field
                    label={
                      internationalBuyer
                        ? {
                            name: "Recipient full name",
                            email: "Email",
                            phone: "Recipient phone number",
                            address: "Recipient street address",
                          }[key]
                        : {
                            name: "Full name",
                            email: "Email",
                            phone: "Phone number",
                            address: "Street address",
                          }[key]
                    }
                    type={key === "email" ? "email" : key === "phone" ? "tel" : "text"}
                    required
                    value={contact[key]}
                    aria-invalid={!!fieldErrors[key]}
                    aria-describedby={fieldErrors[key] ? `checkout-${key}-error` : undefined}
                    className={fieldErrors[key] ? "border-red-500 ring-1 ring-red-500" : undefined}
                    onChange={(e) => {
                      clearFieldError(key);
                      setContact((c) => ({ ...c, [key]: e.target.value }));
                    }}
                    readOnly={key === "email" && !!account.user}
                  />
                  {fieldErrors[key] && (
                    <p id={`checkout-${key}-error`} className="text-xs font-medium text-red-700">
                      {fieldErrors[key]}
                    </p>
                  )}
                </div>
              ))}
            {pickupZones.length > 0 && (
              <div className="flex gap-4">
                {(["delivery", "pickup"] as const).map((value) => (
                  <label key={value} className="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="fulfillment"
                      checked={pickup ? value === "pickup" : value === "delivery"}
                      onChange={() => {
                        setFulfillment(value);
                        if (value === "pickup") setInternationalBuyer(false);
                        setZone(value === "pickup" ? pickupZones[0]?.id || "" : "");
                      }}
                    />
                    {value === "pickup" ? "Pickup" : "Delivery"}
                  </label>
                ))}
              </div>
            )}
            {!pickup && (
              <>
                {hasInternationalDestinations && (
                  <label className="block text-sm font-semibold">
                    Delivery country
                    <select
                      aria-label="Delivery country"
                      className="commerce-input mt-2"
                      required={internationalBuyer}
                      value={destinationCountry}
                      onChange={(event) => {
                        setContact((current) => ({
                          ...current,
                          country: event.target.value,
                          postal_code: "",
                        }));
                        setState("");
                        setZone("");
                        setQuote(null);
                        setError("");
                        clearFieldError("country");
                      }}
                    >
                      {needsDestinationCountryChoice && (
                        <option value="">Select delivery country</option>
                      )}
                      {destinationCountries.map((country) => (
                        <option key={country} value={country}>
                          {country}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {fieldErrors["country"] && (
                  <p className="-mt-3 text-xs font-medium text-red-700">{fieldErrors["country"]}</p>
                )}{" "}
                <label className="block text-sm font-semibold">
                  {destinationCountry.toLowerCase() === "nigeria"
                    ? "State / FCT"
                    : "State / province / region"}
                  <select
                    aria-label={
                      destinationCountry.toLowerCase() === "nigeria"
                        ? "State / FCT"
                        : "State / province / region"
                    }
                    className={`commerce-input mt-2 ${fieldErrors["state"] ? "border-red-500 ring-1 ring-red-500" : ""}`}
                    aria-invalid={!!fieldErrors["state"]}
                    aria-describedby={fieldErrors["state"] ? "checkout-state-error" : undefined}
                    required
                    disabled={needsDestinationCountryChoice}
                    value={state}
                    onChange={(e) => {
                      clearFieldError("state");
                      clearFieldError("area");
                      setState(e.target.value);
                      setZone("");
                      setError("");
                      setQuote(null);
                    }}
                  >
                    <option value="">
                      {needsDestinationCountryChoice
                        ? "Select a country first"
                        : `Select ${destinationCountry.toLowerCase() === "nigeria" ? "state" : "region"}`}
                    </option>
                    {stateOptions.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                {fieldErrors["state"] && (
                  <p id="checkout-state-error" className="-mt-3 text-xs font-medium text-red-700">
                    {fieldErrors["state"]}
                  </p>
                )}
                <label className="block text-sm font-semibold">
                  {destinationCountry.toLowerCase() === "nigeria"
                    ? "Delivery area"
                    : "City / delivery area"}
                  <select
                    aria-label="Delivery area"
                    required
                    aria-invalid={!!fieldErrors["area"]}
                    aria-describedby={fieldErrors["area"] ? "checkout-area-error" : undefined}
                    className={`commerce-input mt-2 ${fieldErrors["area"] ? "border-red-500 ring-1 ring-red-500" : ""}`}
                    disabled={!state || zones.isPending || zones.isError || stateZones.length === 0}
                    value={zone}
                    onChange={(e) => {
                      clearFieldError("area");
                      setZone(e.target.value);
                    }}
                  >
                    <option value="">
                      {zones.isPending
                        ? "Loading delivery areas…"
                        : !state
                          ? `Select a ${destinationCountry.toLowerCase() === "nigeria" ? "state" : "region"} first`
                          : stateZones.length === 0
                            ? "No delivery areas available"
                            : destinationCountry.toLowerCase() === "nigeria"
                              ? "Select LGA / area"
                              : "Select city / delivery area"}
                    </option>
                    {stateZones.map((z) => (
                      <option value={z.id} key={z.id}>
                        {z.lga}
                        {z.area ? ` — ${z.area}` : ""}
                      </option>
                    ))}
                  </select>
                </label>
                {fieldErrors["area"] && (
                  <p id="checkout-area-error" className="-mt-3 text-xs font-medium text-red-700">
                    {fieldErrors["area"]}
                  </p>
                )}
              </>
            )}
            {!pickup && destinationCountry.toLowerCase() !== "nigeria" && (
              <Field
                label="Postal code (if applicable)"
                value={contact.postal_code}
                maxLength={24}
                onChange={(event) =>
                  setContact((current) => ({ ...current, postal_code: event.target.value }))
                }
              />
            )}
            {pickup && (
              <label className="block text-sm font-semibold">
                Pickup location
                <select
                  aria-label="Pickup location"
                  value={zone}
                  required
                  aria-invalid={!!fieldErrors["pickup"]}
                  aria-describedby={fieldErrors["pickup"] ? "checkout-pickup-error" : undefined}
                  className={`commerce-input mt-2 ${fieldErrors["pickup"] ? "border-red-500 ring-1 ring-red-500" : ""}`}
                  onChange={(event) => {
                    clearFieldError("pickup");
                    setZone(event.target.value);
                  }}
                >
                  <option value="">Select pickup location</option>
                  {pickupZones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.area}
                    </option>
                  ))}
                </select>
                {selectedZone && (
                  <span className="mt-2 block text-sm font-normal">{selectedZone.estimate}</span>
                )}
              </label>
            )}
            {pickup && fieldErrors["pickup"] && (
              <p id="checkout-pickup-error" className="-mt-3 text-xs font-medium text-red-700">
                {fieldErrors["pickup"]}
              </p>
            )}
            {zones.isPending && <SectionLoading label="Loading delivery areas" compact />}
            {zones.isError && (
              <div role="alert" className="rounded-xl border border-red-200 p-3 text-sm">
                <p>We couldn’t load delivery areas. Your details are still here.</p>
                <button
                  type="button"
                  className="mt-2 font-semibold text-brand underline"
                  onClick={() => {
                    notifyError(zones.error);
                    void zones.refetch();
                  }}
                >
                  Try again
                </button>
              </div>
            )}
            {zones.isSuccess &&
              !pickup &&
              (activeZones.length === 0 || (!!state && stateZones.length === 0)) && (
                <p className="rounded-xl bg-secondary p-3 text-sm leading-6">
                  {activeZones.length === 0
                    ? "Online delivery isn’t available yet."
                    : `Online delivery isn’t available in ${state} yet.`}{" "}
                  <a
                    className="font-semibold text-brand underline"
                    href={whatsapp(
                      `Hello ReliefPoint, I would like to arrange delivery${state ? ` to ${state}` : ""}.`,
                    )}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Chat with our team
                  </a>
                  .
                </p>
              )}
            <Field
              label="Delivery note (optional)"
              value={contact.note}
              onChange={(e) => setContact((c) => ({ ...c, note: e.target.value }))}
            />
            <button
              className="action-button w-full disabled:cursor-not-allowed disabled:opacity-50"
              disabled={busy}
            >
              {busy ? "Checking…" : "Continue to payment"}
            </button>
            <button
              type="button"
              className="w-full underline"
              onClick={() => (needsRx ? setStep(1) : onBack())}
            >
              {needsRx ? "Back to prescription" : "Back to cart"}
            </button>
          </fieldset>
        </form>
      ) : step === paymentStep ? (
        <div className="space-y-5">
          <div className="rounded-xl border p-4 text-sm">
            <p>
              {internationalBuyer
                ? `Recipient: ${contact.name} · ${contact.phone}`
                : `${contact.name} · ${contact.phone}`}
            </p>
            <p>
              {pickup
                ? selectedZone?.area
                : [
                    contact.address,
                    contact.postal_code,
                    selectedZone?.lga,
                    selectedZone?.state,
                    selectedZone?.country || destinationCountry,
                  ]
                    .filter(Boolean)
                    .join(", ")}
            </p>
            {internationalBuyer && (
              <p className="mt-2">
                Payer: {payer.name} · {payer.email} · {payer.phone}
              </p>
            )}
            {!internationalBuyer && <p>{contact.email}</p>}
            <p className="mt-3">{quote?.eta}</p>
          </div>
          <div className="space-y-3 rounded-xl border border-slate-200 p-4">
            <label className="block text-sm font-semibold">
              Promotion code
              <input
                className="commerce-input mt-2"
                disabled={paymentStarted}
                value={promoCode}
                onChange={(event) => setPromoCode(event.target.value.toUpperCase())}
                placeholder="Enter code"
                maxLength={32}
              />
            </label>
            {account.user ? (
              <label className="block text-sm font-semibold">
                Loyalty points to use
                <input
                  className="commerce-input mt-2"
                  disabled={paymentStarted}
                  type="number"
                  min={0}
                  max={1000000}
                  step={1}
                  value={pointsToRedeem || ""}
                  onChange={(event) =>
                    setPointsToRedeem(
                      Math.max(0, Math.min(1000000, Number(event.target.value) || 0)),
                    )
                  }
                  placeholder="0"
                />
                <span className="mt-1 block text-xs font-normal text-slate-500">
                  {quote?.points_balance ?? "Your"} points available. You can use either a promotion
                  code or points for this order.
                </span>
              </label>
            ) : (
              <p className="text-xs text-slate-500">Sign in to use loyalty points.</p>
            )}
          </div>
          {quote && (
            <div className="space-y-3">
              <dl className="space-y-3 rounded-xl bg-secondary p-4">
                {[
                  ["Subtotal", quote.subtotal],
                  ...(quote.promo_discount
                    ? [
                        [
                          `Promotion${quote.promo_code ? ` (${quote.promo_code})` : ""}`,
                          -quote.promo_discount,
                        ] as [string, number],
                      ]
                    : []),
                  ...(quote.loyalty_discount
                    ? [
                        [
                          `Points used (${quote.points_redeemed ?? 0})`,
                          -quote.loyalty_discount,
                        ] as [string, number],
                      ]
                    : []),
                  [pickup ? "Pickup" : "Delivery", quote.delivery],
                  ...(quote.processing > 0 ? [["Processing fee", quote.processing] as [string, number]] : []),
                  ["Total", quote.total],
                ].map(([label, value]) => (
                  <div key={label} className="flex justify-between">
                    <dt>{label}</dt>
                    <dd className="font-bold">{formatNaira(Number(value) / 100)}</dd>
                  </div>
                ))}
              </dl>
              {quote.paystack_fee_payer === "customer" && (
                <div className="rounded-lg border border-slate-200 p-3 text-xs leading-5 text-slate-600">
                  <p className="font-semibold text-slate-800">Estimated Paystack fee, added at payment</p>
                  <p>
                    Local payment: about {formatNaira(estimatePaystackFee(quote.total) / 100)}. Visa
                    or Mastercard issued abroad: about{" "}
                    {formatNaira(estimatePaystackFee(quote.total, true) / 100)}. Paystack shows the
                    exact fee before payment. These estimates are not included in the order total
                    above.
                  </p>
                </div>
              )}
            </div>
          )}
          <p className="text-xs leading-6">
            By continuing, you agree to our{" "}
            <Link to="/privacy-policy" className="underline">
              privacy
            </Link>
            ,{" "}
            <Link to="/shipping-policy" className="underline">
              shipping
            </Link>{" "}
            and{" "}
            <Link to="/refund-policy" className="underline">
              refund
            </Link>{" "}
            policies.
          </p>
          <button
            className="action-button w-full"
            disabled={busy || paymentConfirmed || !quote || !selectedZone}
            onClick={() => void confirm()}
          >
            {paymentConfirmed
              ? "Payment confirmed"
              : busy
                ? "Opening secure checkout…"
                : order
                  ? "Open Paystack checkout"
                  : `Pay ${formatNaira((quote?.total ?? 0) / 100)}`}
          </button>
          {order && !paymentConfirmed && (
            <button
              type="button"
              className="w-full rounded-xl border border-brand/20 px-4 py-3 font-semibold text-brand hover:bg-blue-50"
              disabled={busy || checkingPayment}
              onClick={() => void checkPaymentStatus()}
            >
              {checkingPayment ? "Checking payment…" : "Check payment status"}
            </button>
          )}
          {!paymentStarted && (
            <button className="w-full underline" onClick={() => setStep(deliveryStep)}>
              Edit delivery details
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}
