import { render } from "./render";
import { fireEvent, screen, cleanup, within, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CommerceProvider } from "@/components/commerce-provider";
import { PharmacyStorefront } from "@/components/pharmacy-storefront";
import { WISHLIST_STORAGE_KEY } from "@/lib/commerce";
import { saveCookiePreferences } from "@/lib/cookie-preferences";
beforeEach(() => {
  localStorage.clear();
  saveCookiePreferences(true);
  HTMLElement.prototype.scrollIntoView = vi.fn();
});
afterEach(cleanup);
describe("retail storefront", () => {
  it("renders a dedicated catalog with home and category navigation", () => {
    render(
      <CommerceProvider>
        <PharmacyStorefront design="flagship" catalogOnly />
      </CommerceProvider>,
    );
    expect(screen.getAllByRole("heading", { name: "Shop all products" })).toHaveLength(2);
    expect(
      screen
        .getAllByRole("link", { name: "Home" })
        .every((link) => link.getAttribute("href") === "/"),
    ).toBe(true);
    expect(screen.getByRole("navigation", { name: "Product categories" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Featured collections" })).not.toBeInTheDocument();
    fireEvent.click(
      within(screen.getByRole("navigation", { name: "Product categories" })).getByRole("button", {
        name: "Medical Devices",
      }),
    );
    expect(screen.getAllByRole("heading", { name: "Medical Devices" }).length).toBeGreaterThan(0);
    expect(screen.getByText("Omron M2 BP Monitor")).toBeInTheDocument();
  });
  it("shows the pharmacy logo and one category section before products", () => {
    const { container } = render(
      <CommerceProvider>
        <PharmacyStorefront design="flagship" />
      </CommerceProvider>,
    );
    const categorySection = container.querySelector(".shop-category-section");
    const productSection = container.querySelector("#shop");
    expect(container.querySelector("header .retail-logo img")).toBeInTheDocument();
    expect(categorySection).toHaveTextContent("Shop by category");
    expect(
      categorySection!.compareDocumentPosition(productSection!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(container.querySelector(".catalog-pills")).not.toBeInTheDocument();
    fireEvent.click(within(categorySection as HTMLElement).getByRole("button", { name: "OTC" }));
    expect(screen.getByRole("heading", { name: "OTC" })).toBeInTheDocument();
  });
  it("searches, sorts and saves a product without repeated demo copy", async () => {
    const { container } = render(
      <CommerceProvider>
        <PharmacyStorefront design="flagship" />
      </CommerceProvider>,
    );
    expect(screen.queryByText(/demo/i)).not.toBeInTheDocument();
    const search = within(container.querySelector(".desktop-search") as HTMLElement);
    fireEvent.change(search.getByLabelText("Search products"), { target: { value: "cerave" } });
    await waitFor(
      () => expect(container.querySelectorAll(".retail-product-grid article")).toHaveLength(2),
      { timeout: 3500 },
    );
    expect(container.querySelectorAll(".retail-product-grid article")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Filters" }));
    fireEvent.change(
      within(screen.getByRole("dialog", { name: "Filter products" })).getByLabelText("Sort by"),
      { target: { value: "price-low" } },
    );
    fireEvent.click(
      within(screen.getByRole("dialog", { name: "Filter products" })).getByRole("button", {
        name: "Apply filters",
      }),
    );
    expect(container.querySelector(".retail-product-grid article h3")).toHaveTextContent(
      "CeraVe Hydrating Cleanser",
    );
    fireEvent.click(screen.getByLabelText("Save CeraVe Hydrating Cleanser"));
    expect(localStorage.getItem(WISHLIST_STORAGE_KEY)).toContain("cleanser");
    fireEvent.click(screen.getByLabelText("Open wishlist, 1 items"));
    expect(screen.getByRole("dialog")).toHaveTextContent("CeraVe Hydrating Cleanser");
  });
  it("copies a direct product page link from the share control when native sharing is unavailable", async () => {
    const clipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, "clipboard");
    const shareDescriptor = Object.getOwnPropertyDescriptor(navigator, "share");
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    Object.defineProperty(navigator, "share", { configurable: true, value: undefined });
    try {
      render(
        <CommerceProvider>
          <PharmacyStorefront design="flagship" />
        </CommerceProvider>,
      );
      fireEvent.click(screen.getByRole("button", { name: "Share CeraVe Hydrating Cleanser" }));
      await waitFor(() =>
        expect(writeText).toHaveBeenCalledWith(
          expect.stringContaining("/products/cerave-hydrating-cleanser"),
        ),
      );
    } finally {
      if (clipboardDescriptor) Object.defineProperty(navigator, "clipboard", clipboardDescriptor);
      else Reflect.deleteProperty(navigator, "clipboard");
      if (shareDescriptor) Object.defineProperty(navigator, "share", shareDescriptor);
      else Reflect.deleteProperty(navigator, "share");
    }
  });
  it("opens accessible navigation and filters by a department", () => {
    render(
      <CommerceProvider>
        <PharmacyStorefront design="marketplace" />
      </CommerceProvider>,
    );
    fireEvent.click(screen.getByLabelText("Open navigation"));
    const menu = screen.getByRole("dialog", { name: "Store navigation" });
    expect(menu).toHaveTextContent("Health services");
    expect(menu).toHaveTextContent("Health tips");
    fireEvent.click(within(menu).getByLabelText("Close menu"));
    fireEvent.click(document.querySelector(".department-toggle") as HTMLElement);
    fireEvent.click(
      within(document.querySelector(".mega-menu") as HTMLElement).getByText("Oral Care"),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("Sensodyne Daily Care")).toBeInTheDocument();
    expect(screen.queryByText("Omron M2 BP Monitor")).not.toBeInTheDocument();
  });
  it("lists Shop from abroad under Health services", () => {
    render(
      <CommerceProvider>
        <PharmacyStorefront design="flagship" />
      </CommerceProvider>,
    );
    fireEvent.click(
      document.querySelector(".health-services-dropdown:not(.health-services-dropdown-mobile) summary") as HTMLElement,
    );
    expect(screen.getByRole("link", { name: "Shop from abroad" })).toHaveAttribute(
      "href",
      "/buy-from-abroad",
    );
  });
  it("moves through the four homepage offers and links to their destinations", () => {
    render(
      <CommerceProvider>
        <PharmacyStorefront design="flagship" />
      </CommerceProvider>,
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Buy Genuine Medicines in Nigeria.",
    );
    fireEvent.click(screen.getByLabelText("Next feature"));
    expect(
      within(document.querySelector(".hero-copy")!).getByRole("heading", { level: 2 }),
    ).toHaveTextContent("Order Medications,From Abroad.");
    expect(screen.getByRole("link", { name: "Buy From Abroad" })).toHaveAttribute(
      "href",
      "/buy-from-abroad",
    );
    fireEvent.click(screen.getByLabelText("Next feature"));
    expect(
      within(document.querySelector(".hero-copy")!).getByRole("heading", { level: 2 }),
    ).toHaveTextContent("Can’t Find a Medicationor Product?");
    expect(screen.getByRole("link", { name: "Request a product" })).toHaveAttribute(
      "href",
      "/request-prescription",
    );
    fireEvent.click(screen.getByLabelText("Next feature"));
    expect(
      within(document.querySelector(".hero-copy")!).getByRole("heading", { level: 2 }),
    ).toHaveTextContent("Speak With a Pharmacist");
    expect(screen.getByRole("link", { name: "Consult A Pharmacist" })).toHaveAttribute(
      "href",
      "/services/talk-to-a-pharmacist",
    );
    fireEvent.click(screen.getByLabelText("Previous feature"));
    expect(
      within(document.querySelector(".hero-copy")!).getByRole("heading", { level: 2 }),
    ).toHaveTextContent("Can’t Find a Medicationor Product?");
    fireEvent.click(screen.getByLabelText("Previous feature"));
    expect(
      within(document.querySelector(".hero-copy")!).getByRole("heading", { level: 2 }),
    ).toHaveTextContent("Order Medications,From Abroad.");
    fireEvent.click(screen.getByLabelText("Previous feature"));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Buy Genuine Medicines in Nigeria.",
    );
  });
  it("opens the device and health drinks categories from their new sections", () => {
    render(
      <CommerceProvider>
        <PharmacyStorefront design="flagship" />
      </CommerceProvider>,
    );
    expect(screen.getByRole("group", { name: "Medical device pictures" })).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: /On Call glucose monitor\. Shop medical devices/ }),
    );
    expect(screen.getByRole("heading", { name: "Medical Devices" })).toBeInTheDocument();
    expect(screen.getByText("Omron M2 BP Monitor")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Back to featured" }));
    expect(screen.getByRole("group", { name: "Health drink pictures" })).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: /Wellman vitamin drink\. Shop health drinks/ }),
    );
    expect(screen.getByRole("heading", { name: "Health Drinks" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Back to featured" }));
    expect(screen.getByRole("group", { name: "Cosmetics pictures" })).toBeInTheDocument();
    expect(
      document
        .querySelector(".health-drinks-feature")!
        .compareDocumentPosition(document.querySelector(".cosmetics-feature")!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: /CeraVe Moisturizing Cream\. Shop cosmetics/ }),
    );
    expect(screen.getByRole("heading", { name: "Cosmetics" })).toBeInTheDocument();
  });
  it("shows discounted and promotional products in a deals section below the category collections", () => {
    const { container } = render(
      <CommerceProvider>
        <PharmacyStorefront design="flagship" />
      </CommerceProvider>,
    );
    const cosmetics = container.querySelector(".cosmetics-feature");
    const deals = screen.getByRole("region", { name: "Discount deals" });
    expect(
      cosmetics!.compareDocumentPosition(deals) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(deals).toHaveTextContent("CeraVe Moisturising Cream");
    expect(within(deals).getByRole("button", { name: "View all deals" })).toBeInTheDocument();
  });
  it("opens filters in a modal on mobile and keeps selections after applying", () => {
    const originalWidth = window.innerWidth;
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });
    try {
      render(
        <CommerceProvider>
          <PharmacyStorefront design="flagship" />
        </CommerceProvider>,
      );
      fireEvent.click(screen.getByRole("button", { name: "OTC" }));
      expect(screen.queryByLabelText("Sort by")).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Filters" }));
      const modal = screen.getByRole("dialog", { name: "Filter products" });
      fireEvent.change(within(modal).getByLabelText("Sort by"), { target: { value: "price-low" } });
      fireEvent.click(within(modal).getByText("Apply filters"));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(screen.queryByLabelText("Sort by")).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Filters" }));
      expect(screen.getByLabelText("Sort by")).toHaveValue("price-low");
      fireEvent.click(within(screen.getByRole("dialog")).getByText("Clear filters"));
      expect(screen.getByLabelText("Category")).toHaveValue("All");
      expect(screen.getByLabelText("Sort by")).toHaveValue("featured");
      fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    } finally {
      Object.defineProperty(window, "innerWidth", { configurable: true, value: originalWidth });
    }
  });
});
