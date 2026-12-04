import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { StrictMode } from "react";
import { cleanup, screen, fireEvent, waitFor } from "@testing-library/react";
import { render } from "./render";
import { LiveCheckout } from "@/components/live-checkout";
import type { Product } from "@/lib/commerce";
import { deliveryState } from "@/lib/nigeria";

const deliveryZone = {
  id: "00000000-0000-4000-8000-000000000002",
  state: "Lagos",
  lga: "Ikeja",
  area: "Oregun",
  fee_kobo: 200000,
  estimate: "Next working day",
  active: true,
};
const basket = [
  {
    product: {
      id: "00000000-0000-4000-8000-000000000001",
      name: "Vitamin C",
      category: "Vitamins",
      detail: "Pack",
      price: 1000,
      image: "photo.webp",
      inStock: true,
      prescription: false,
      deal: false,
      live: true,
    },
    quantity: 1,
  },
];
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
describe("server-backed checkout", () => {
  it("restores abroad payer and recipient choices after checkout is closed", async () => {
    localStorage.clear();
    sessionStorage.clear();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (path: string) =>
        Response.json(path.includes("zones") ? { zones: [deliveryZone] } : {}),
      ),
    );
    const first = render(<LiveCheckout cart={basket} onBack={() => {}} activeStep={1} />);
    fireEvent.click(screen.getByRole("checkbox", { name: /ordering from abroad/ }));
    for (const [label, value] of [
      ["Your name", "Ayo Buyer"],
      ["Your email", "ayo@example.com"],
      ["Your phone number", "+447700900123"],
    ])
      fireEvent.change(screen.getByLabelText(label!), { target: { value } });
    fireEvent.click(screen.getByRole("checkbox", { name: /also the recipient/ }));

    first.unmount();
    render(<LiveCheckout cart={basket} onBack={() => {}} activeStep={1} />);
    expect(screen.getByRole("checkbox", { name: /ordering from abroad/ })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: /also the recipient/ })).toBeChecked();
    expect(screen.getByLabelText("Your name")).toHaveValue("Ayo Buyer");
    expect(screen.getByLabelText("Your email")).toHaveValue("ayo@example.com");
    expect(screen.getByLabelText("Your phone number")).toHaveValue("+447700900123");
    expect(await screen.findByLabelText("Recipient street address")).toBeInTheDocument();
  });

  it("shows an international address only for configured delivery zones", async () => {
    const internationalZone = {
      ...deliveryZone,
      id: "00000000-0000-4000-8000-000000000005",
      country: "United Kingdom",
      state: "England",
      lga: "London",
      area: "SW1A",
      fee_kobo: 125000,
    };
    const request = vi.fn(async (path: string, _options?: RequestInit) =>
      Response.json(
        path.includes("zones")
          ? { zones: [deliveryZone, internationalZone] }
          : {
              quote: {
                subtotal: 100000,
                delivery: 125000,
                processing: 14721,
                total: 239721,
                prescription: false,
                eta: "3–5 business days",
              },
            },
      ),
    );
    vi.stubGlobal("fetch", request);
    render(<LiveCheckout cart={basket} onBack={() => {}} />);
    await screen.findByRole("option", { name: "Lagos" });
    fireEvent.change(screen.getByLabelText("State / FCT"), { target: { value: "Lagos" } });
    await screen.findByRole("option", { name: /Ikeja/ });
    for (const [label, value] of [
      ["Full name", "Amina Abroad"],
      ["Email", "amina@example.com"],
      ["Phone number", "+447700900123"],
      ["Street address", "1 Example Street"],
    ])
      fireEvent.change(screen.getByLabelText(label!), { target: { value } });
    fireEvent.change(screen.getByLabelText("Delivery country"), {
      target: { value: "United Kingdom" },
    });
    fireEvent.change(screen.getByLabelText("State / province / region"), {
      target: { value: "England" },
    });
    await screen.findByRole("option", { name: /London/ });
    fireEvent.change(screen.getByLabelText("City / delivery area"), {
      target: { value: internationalZone.id },
    });
    fireEvent.change(screen.getByLabelText("Postal code (if applicable)"), {
      target: { value: "SW1A 1AA" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
    expect(await screen.findByRole("heading", { name: "Review & pay" })).toBeInTheDocument();
    expect(screen.queryByText("Payment method")).not.toBeInTheDocument();
    const quoteRequest = request.mock.calls.find(([path]) => path.includes("checkout/quote"));
    expect(JSON.parse(String(quoteRequest?.[1]?.body))).toMatchObject({
      zone_id: internationalZone.id,
      contact: {
        country: "United Kingdom",
        postal_code: "SW1A 1AA",
        address: "1 Example Street",
      },
    });
  });

  it("requires an overseas order to choose its destination country before its region", async () => {
    const internationalZone = {
      ...deliveryZone,
      id: "00000000-0000-4000-8000-000000000005",
      country: "United Kingdom",
      state: "England",
      lga: "London",
      area: "SW1A",
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (path: string) =>
        Response.json(path.includes("zones") ? { zones: [deliveryZone, internationalZone] } : {}),
      ),
    );
    render(<LiveCheckout cart={basket} onBack={() => {}} />);
    await screen.findByRole("option", { name: "United Kingdom" });
    fireEvent.click(screen.getByRole("checkbox", { name: /ordering from abroad/ }));

    const country = screen.getByLabelText("Delivery country");
    const region = screen.getByLabelText("State / province / region");
    expect(country).toHaveValue("");
    expect(region).toBeDisabled();
    expect(screen.getByRole("option", { name: "Select a country first" })).toBeInTheDocument();

    fireEvent.change(country, { target: { value: "United Kingdom" } });
    expect(region).toBeEnabled();
    expect(screen.getByRole("option", { name: "England" })).toBeInTheDocument();
  });

  it("sends overseas payer and Nigerian recipient details as separate fields", async () => {
    const request = vi.fn(async (path: string, options?: RequestInit) =>
      Response.json(
        path.includes("zones")
          ? { zones: [deliveryZone] }
          : {
              quote: {
                subtotal: 100000,
                delivery: 200000,
                processing: 0,
                total: 300000,
                paystack_fee_payer: "customer",
                prescription: false,
                eta: "Next working day",
              },
            },
      ),
    );
    vi.stubGlobal("fetch", request);
    render(<LiveCheckout cart={basket} onBack={() => {}} />);
    fireEvent.click(screen.getByRole("checkbox", { name: /ordering from abroad/ }));
    for (const [label, value] of [
      ["Your name", "Ayo Buyer"],
      ["Your email", "ayo@example.com"],
      ["Your phone number", "+447700900123"],
      ["Recipient full name", "Mama Buyer"],
      ["Recipient phone number", "08012345678"],
      ["Recipient street address", "1 Test Street"],
    ])
      fireEvent.change(screen.getByLabelText(label!), { target: { value } });
    await screen.findByRole("option", { name: "Lagos" });
    fireEvent.change(screen.getByLabelText("State / FCT"), { target: { value: "Lagos" } });
    await screen.findByRole("option", { name: /Ikeja/ });
    fireEvent.change(screen.getByLabelText("Delivery area"), {
      target: { value: deliveryZone.id },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
    expect(await screen.findByRole("heading", { name: "Review & pay" })).toBeInTheDocument();
    expect(screen.getByText(/Estimated Paystack fee, added at payment/)).toBeVisible();
    expect(screen.getByText(/not included in the order total above/)).toBeVisible();
    expect(screen.queryByText("Processing fee")).not.toBeInTheDocument();
    const quoteRequest = request.mock.calls.find(([path]) => path.includes("checkout/quote"));
    const input = JSON.parse(String(quoteRequest?.[1]?.body));
    expect(input).toMatchObject({
      international_buyer: true,
      payer: { name: "Ayo Buyer", email: "ayo@example.com", phone: "+447700900123" },
      contact: {
        name: "Mama Buyer",
        email: "ayo@example.com",
        phone: "08012345678",
        address: "1 Test Street",
      },
    });
  });

  it("shows a recipient phone validation error beside the phone field, not the address", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (path: string) =>
        Response.json(path.includes("zones") ? { zones: [deliveryZone] } : {}),
      ),
    );
    render(<LiveCheckout cart={basket} onBack={() => {}} />);
    fireEvent.click(screen.getByRole("checkbox", { name: /ordering from abroad/ }));
    for (const [label, value] of [
      ["Your name", "Ayo Buyer"],
      ["Your email", "ayo@example.com"],
      ["Your phone number", "+447700900123"],
      ["Recipient full name", "Mama Buyer"],
      ["Recipient phone number", "080"],
      ["Recipient street address", "1 Test Street"],
    ])
      fireEvent.change(screen.getByLabelText(label!), { target: { value } });
    await screen.findByRole("option", { name: "Lagos" });
    fireEvent.change(screen.getByLabelText("State / FCT"), { target: { value: "Lagos" } });
    await screen.findByRole("option", { name: /Ikeja/ });
    fireEvent.change(screen.getByLabelText("Delivery area"), {
      target: { value: deliveryZone.id },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));

    const phoneError = await screen.findByText("Enter a valid phone number.");
    const addressInput = screen.getByLabelText("Recipient street address");
    expect(
      phoneError.compareDocumentPosition(addressInput) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(addressInput.closest("div.space-y-1")).not.toHaveTextContent(
      "Enter a valid phone number.",
    );
  });

  it("uses the overseas payer details when they are also the recipient", async () => {
    const request = vi.fn(async (path: string, options?: RequestInit) =>
      Response.json(
        path.includes("zones")
          ? { zones: [deliveryZone] }
          : {
              quote: {
                subtotal: 100000,
                delivery: 200000,
                processing: 14721,
                total: 314721,
                prescription: false,
                eta: "Next working day",
              },
            },
      ),
    );
    vi.stubGlobal("fetch", request);
    render(<LiveCheckout cart={basket} onBack={() => {}} />);
    fireEvent.click(screen.getByRole("checkbox", { name: /ordering from abroad/ }));
    for (const [label, value] of [
      ["Your name", "Ayo Buyer"],
      ["Your email", "ayo@example.com"],
      ["Your phone number", "+447700900123"],
    ])
      fireEvent.change(screen.getByLabelText(label!), { target: { value } });
    fireEvent.click(screen.getByRole("checkbox", { name: /also the recipient/ }));

    expect(screen.queryByLabelText("Recipient full name")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Recipient phone number")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Recipient street address"), {
      target: { value: "1 Test Street" },
    });
    await screen.findByRole("option", { name: "Lagos" });
    fireEvent.change(screen.getByLabelText("State / FCT"), { target: { value: "Lagos" } });
    await screen.findByRole("option", { name: /Ikeja/ });
    fireEvent.change(screen.getByLabelText("Delivery area"), {
      target: { value: deliveryZone.id },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
    expect(await screen.findByRole("heading", { name: "Review & pay" })).toBeInTheDocument();

    const quoteRequest = request.mock.calls.find(([path]) => path.includes("checkout/quote"));
    expect(JSON.parse(String(quoteRequest?.[1]?.body))).toMatchObject({
      payer: { name: "Ayo Buyer", email: "ayo@example.com", phone: "+447700900123" },
      contact: {
        name: "Ayo Buyer",
        email: "ayo@example.com",
        phone: "+447700900123",
        address: "1 Test Street",
      },
    });
  });

  it("continues to payment when effects are replayed in strict mode", async () => {
    const orderId = "00000000-0000-4000-8000-000000000004";
    const resumePopup = vi.fn();
    vi.stubGlobal(
      "PaystackPop",
      class {
        resumeTransaction = resumePopup;
      },
    );
    const request = vi.fn(async (path: string, _options?: RequestInit) => {
      if (path.includes("zones")) return Response.json({ zones: [deliveryZone] });
      if (path.includes("checkout/quote"))
        return Response.json({
          quote: {
            subtotal: 100000,
            delivery: 200000,
            processing: 14721,
            total: 314721,
            prescription: false,
            eta: "Next working day",
          },
        });
      if (path.includes("checkout/start"))
        return Response.json({
          order: { id: orderId, reference: "RP-test", needs_prescription: false },
          quote: {
            subtotal: 100000,
            delivery: 200000,
            processing: 14721,
            total: 314721,
            prescription: false,
            eta: "Next working day",
          },
        });
      if (path.includes("payments/initialize"))
        return Response.json({
          url: "https://checkout.paystack.com/test",
          access_code: "test_access_code",
        });
      return Response.json({});
    });
    vi.stubGlobal("fetch", request);
    render(
      <StrictMode>
        <LiveCheckout cart={basket} onBack={() => {}} />
      </StrictMode>,
    );
    for (const [label, value] of [
      ["Full name", "Amina Test"],
      ["Email", "amina@example.com"],
      ["Phone number", "08012345678"],
      ["Street address", "12 Oregun Road"],
    ])
      fireEvent.change(screen.getByLabelText(label!), { target: { value } });
    await screen.findByRole("option", { name: /Ikeja/ });
    fireEvent.change(screen.getByLabelText("State / FCT"), { target: { value: "Lagos" } });
    await screen.findByRole("option", { name: /Ikeja/ });
    fireEvent.change(screen.getByLabelText("Delivery area"), {
      target: { value: deliveryZone.id },
    });
    fireEvent.submit(screen.getByText("Continue to payment").closest("form")!);
    await screen.findByRole("button", { name: /^Pay / });
    fireEvent.click(screen.getByRole("button", { name: /^Pay / }));
    await waitFor(() =>
      expect(request.mock.calls.some(([path]) => path.includes("payments/initialize"))).toBe(true),
    );
    expect(resumePopup).toHaveBeenCalledWith("test_access_code");
    expect(screen.getByRole("button", { name: "Check payment status" })).toBeInTheDocument();
    const paymentCall = request.mock.calls.find(([path]) => path.includes("payments/initialize"));
    expect(JSON.parse(String(paymentCall?.[1]?.body))).not.toHaveProperty("channel");
  });
  it("requires a prescription before opening delivery details", async () => {
    const prescriptionBasket = [
      {
        ...basket[0]!,
        product: { ...basket[0]!.product, prescription: true },
      },
    ];
    const request = vi.fn(async (path: string) =>
      Response.json(path.includes("zones") ? { zones: [deliveryZone] } : { quote: {} }),
    );
    vi.stubGlobal("fetch", request);
    render(<LiveCheckout cart={prescriptionBasket} onBack={() => {}} />);
    expect(screen.getByRole("heading", { name: "Add your prescription" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Proceed" })).toBeDisabled();
    expect(request.mock.calls.some(([path]) => path.includes("checkout/quote"))).toBe(false);
  });

  it("lets customers submit incomplete delivery details and marks each missing field", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ zones: [deliveryZone] })),
    );
    render(<LiveCheckout cart={basket} onBack={() => {}} />);
    await screen.findByRole("option", { name: "Ikeja — Oregun" });
    const continueButton = screen.getByRole("button", { name: "Continue to payment" });
    expect(continueButton).toBeEnabled();
    fireEvent.click(continueButton);
    expect(await screen.findByRole("alert")).toHaveTextContent("fields marked below");
    for (const label of ["Full name", "Email", "Phone number", "Street address", "Delivery area"])
      expect(screen.getByLabelText(label)).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Choose a delivery area to continue.")).toBeVisible();
  });

  it("lets a customer attach a prescription before delivery, then proceed to payment review", async () => {
    const prescriptionBasket = [
      { ...basket[0]!, product: { ...basket[0]!.product, prescription: true } },
    ];
    const request = vi.fn(async (path: string) =>
      Response.json(
        path.includes("zones")
          ? { zones: [deliveryZone] }
          : {
              quote: {
                subtotal: 100000,
                delivery: 200000,
                processing: 14721,
                total: 314721,
                prescription: true,
                eta: "Owner estimate",
              },
            },
      ),
    );
    vi.stubGlobal("fetch", request);
    render(<LiveCheckout cart={prescriptionBasket} onBack={() => {}} />);
    expect(screen.getByRole("heading", { name: "Add your prescription" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Take a photo" })).toBeInTheDocument();
    const prescription = new File(["prescription"], "prescription.pdf", {
      type: "application/pdf",
    });
    fireEvent.change(screen.getByLabelText("Choose prescription file"), {
      target: { files: [prescription] },
    });
    expect(screen.getByText("prescription.pdf")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Proceed" }));
    expect(screen.getByRole("heading", { name: "Contact & delivery" })).toBeInTheDocument();
    for (const [label, value] of [
      ["Full name", "Amina Test"],
      ["Email", "amina@example.com"],
      ["Phone number", "08012345678"],
      ["Street address", "12 Oregun Road"],
    ])
      fireEvent.change(screen.getByLabelText(label!), { target: { value } });
    await screen.findByRole("option", { name: "Lagos" });
    fireEvent.change(screen.getByLabelText("State / FCT"), { target: { value: "Lagos" } });
    await screen.findByRole("option", { name: /Ikeja/ });
    fireEvent.change(screen.getByLabelText("Delivery area"), {
      target: { value: deliveryZone.id },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
    expect(await screen.findByRole("heading", { name: "Review & pay" })).toBeInTheDocument();
    expect(request.mock.calls.some(([path]) => path.includes("checkout/quote"))).toBe(true);
  });

  it("offers pickup only at an active admin-configured location and does not require a street address", async () => {
    const pickup = {
      ...deliveryZone,
      id: "00000000-0000-4000-8000-000000000003",
      state: "Pickup",
      lga: "Pharmacy",
      area: "ReliefPoint Oregun",
      fulfillment_method: "pickup",
      fee_kobo: 0,
    };
    const request = vi.fn(async (path: string) =>
      Response.json(
        path.includes("zones")
          ? { zones: [deliveryZone, pickup] }
          : {
              quote: {
                subtotal: 100000,
                delivery: 0,
                processing: 1523,
                total: 101523,
                eta: "Ready today",
                prescription: false,
              },
            },
      ),
    );
    vi.stubGlobal("fetch", request);
    render(<LiveCheckout cart={basket} onBack={() => {}} />);
    fireEvent.click(await screen.findByRole("radio", { name: "Pickup" }));
    expect(screen.queryByLabelText("Street address")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("State / FCT")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Pickup location")).toHaveValue(pickup.id);
    for (const [label, value] of [
      ["Full name", "Amina Test"],
      ["Email", "amina@example.com"],
      ["Phone number", "08012345678"],
    ])
      fireEvent.change(screen.getByLabelText(label!), { target: { value } });
    fireEvent.submit(screen.getByRole("button", { name: "Continue to payment" }).closest("form")!);
    await screen.findByRole("button", { name: /^Pay / });
    const call = request.mock.calls.find(([path]) => path.includes("checkout/quote"));
    expect(call).toBeDefined();
  });
  it("keeps delivery details visible when checkout is blocked before payment review", async () => {
    const request = vi.fn(async (path: string) =>
      path.includes("zones")
        ? Response.json({ zones: [deliveryZone] })
        : Response.json(
            {
              error: {
                code: "CHECKOUT_UNAVAILABLE",
                message:
                  "Online checkout is temporarily unavailable. Your basket is saved. Please contact our pharmacy team.",
              },
            },
            { status: 503 },
          ),
    );
    vi.stubGlobal("fetch", request);
    render(<LiveCheckout cart={basket} onBack={() => {}} />);
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Amina Test" } });
    await screen.findByRole("option", { name: "Lagos" });
    fireEvent.change(screen.getByLabelText("State / FCT"), { target: { value: "Lagos" } });
    await screen.findByRole("option", { name: "Ikeja — Oregun" });
    fireEvent.change(screen.getByLabelText("Delivery area"), {
      target: { value: deliveryZone.id },
    });
    fireEvent.submit(screen.getByRole("button", { name: "Continue to payment" }).closest("form")!);
    await screen.findByRole("alert");
    expect(screen.getByLabelText("Full name")).toHaveValue("Amina Test");
    expect(screen.getByLabelText("Delivery area")).toHaveValue(deliveryZone.id);
    expect(screen.queryByRole("button", { name: /^Pay / })).not.toBeInTheDocument();
    expect(request.mock.calls.some(([path]) => path.includes("checkout/start"))).toBe(false);
  });
  it("shows no unconfigured states and prevents unavailable checkout", async () => {
    const request = vi.fn(async (_path: string) => Response.json({ zones: [] }));
    vi.stubGlobal("fetch", request);
    render(<LiveCheckout cart={basket} onBack={() => {}} />);
    expect(screen.getByLabelText("State / FCT").querySelectorAll("option")).toHaveLength(1);
    await screen.findByText("Online delivery isn’t available yet.", { exact: false });
    expect(screen.queryByRole("radio", { name: "Pickup" })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Delivery area")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Continue to payment" })).toBeEnabled();
    fireEvent.submit(screen.getByRole("button", { name: "Continue to payment" }).closest("form")!);
    expect(screen.getByRole("alert")).toHaveTextContent("fields marked below");
    expect(screen.getByLabelText("Delivery area")).toHaveAttribute("aria-invalid", "true");
    expect(request.mock.calls.some((call) => String(call[0]).includes("checkout/quote"))).toBe(
      false,
    );
  });
  it("clears the area on state change and supports existing Abuja zone names", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          zones: [
            deliveryZone,
            { ...deliveryZone, id: "abuja-zone", state: "Abuja", lga: "AMAC", area: "Wuse" },
            { ...deliveryZone, id: "hidden-zone", lga: "Not offered", active: false },
          ],
        }),
      ),
    );
    render(<LiveCheckout cart={basket} onBack={() => {}} />);
    await screen.findByRole("option", { name: "Lagos" });
    expect(screen.getByLabelText("State / FCT")).toHaveValue("Lagos");
    await screen.findByRole("option", { name: "Ikeja — Oregun" });
    fireEvent.change(screen.getByLabelText("Delivery area"), {
      target: { value: deliveryZone.id },
    });
    expect(screen.getByRole("button", { name: "Continue to payment" })).toBeEnabled();
    expect(screen.queryByRole("option", { name: "Not offered — Oregun" })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("State / FCT"), { target: { value: "Abuja (FCT)" } });
    expect(screen.getByLabelText("Delivery area")).toHaveValue("");
    expect(screen.getByRole("option", { name: "AMAC — Wuse" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue to payment" })).toBeEnabled();
    expect(screen.queryByRole("option", { name: "Ogun" })).not.toBeInTheDocument();
  });
  it("retries loading delivery areas while preserving contact details and the selected state", async () => {
    let available = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        available
          ? Response.json({ zones: [deliveryZone] })
          : Response.json(
              { error: { code: "DATA_UNAVAILABLE", message: "Try again later." } },
              { status: 503 },
            ),
      ),
    );
    render(<LiveCheckout cart={basket} onBack={() => {}} />);
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Amina Test" } });
    await screen.findByText("We couldn’t load delivery areas. Your details are still here.");
    expect(screen.getByRole("button", { name: "Continue to payment" })).toBeEnabled();
    available = true;
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByRole("option", { name: "Ikeja — Oregun" });
    expect(screen.getByLabelText("Full name")).toHaveValue("Amina Test");
    expect(screen.getByLabelText("State / FCT")).toHaveValue("Lagos");
  });
  it.each(["Abuja", "fct", "Abuja (FCT)", "Federal Capital Territory"])(
    "matches FCT aliases for existing addresses: %s",
    (value) => {
      expect(deliveryState(value)).toBe("Abuja (FCT)");
    },
  );
  it("captures guest contact details before quoting and keeps them when payment is unavailable", async () => {
    const id = "00000000-0000-4000-8000-000000000001";
    const zone = "00000000-0000-4000-8000-000000000002";
    const product: Product = {
      id,
      name: "Product",
      category: "OTC",
      detail: "Pack",
      price: 1000,
      image: "image.webp",
      inStock: true,
      prescription: false,
      deal: false,
      live: true,
    };
    const request = vi.fn().mockImplementation(async (path: string) =>
      path.includes("zones")
        ? Response.json({
            zones: [
              {
                id: zone,
                state: "Lagos",
                lga: "Ikeja",
                area: "",
                fee_kobo: 200000,
                estimate: "Owner estimate",
              },
            ],
          })
        : path.includes("checkout/quote")
          ? Response.json({
              quote: {
                subtotal: 100000,
                delivery: 200000,
                processing: 14721,
                total: 314721,
                prescription: false,
                eta: "Owner estimate",
              },
            })
          : Response.json(
              {
                error: {
                  code: "PAYMENTS_UNAVAILABLE",
                  message: "Online payment isn’t available yet. Please contact our pharmacy team.",
                },
              },
              { status: 503 },
            ),
    );
    vi.stubGlobal("fetch", request);
    render(<LiveCheckout cart={[{ product, quantity: 1 }]} onBack={() => {}} />);
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Amina Test" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "amina@example.com" } });
    fireEvent.change(screen.getByLabelText("Phone number"), {
      target: { value: "08012345678" },
    });
    fireEvent.change(screen.getByLabelText("Street address"), {
      target: { value: "1 Test Street" },
    });
    await screen.findByRole("option", { name: "Lagos" });
    fireEvent.change(screen.getByLabelText("State / FCT"), { target: { value: "Lagos" } });
    await screen.findByRole("option", { name: "Ikeja" });
    fireEvent.change(screen.getByLabelText("Delivery area"), { target: { value: zone } });
    fireEvent.submit(screen.getByText("Continue to payment").closest("form")!);
    await screen.findByText("Processing fee");
    const quoteCall = request.mock.calls.find((call) => String(call[0]).includes("checkout/quote"));
    expect(JSON.parse(quoteCall![1].body).contact.email).toBe("amina@example.com");
    fireEvent.click(screen.getByRole("button", { name: /^Pay / }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("Online payment isn’t available yet"),
    );
    expect(screen.getByText("amina@example.com")).toBeInTheDocument();
    expect(request.mock.calls.some((call) => String(call[0]).includes("payments/initialize"))).toBe(
      false,
    );
  });
});
