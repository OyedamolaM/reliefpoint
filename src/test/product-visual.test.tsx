import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProductVisual } from "@/components/product-visual";
import type { Product } from "@/lib/commerce";

const product: Product = {
  id: "cerave-cleanser",
  name: "CeraVe Hydrating Cleanser",
  detail: "Hydrating cleanser · 236 ml",
  category: "Cosmetics",
  price: 1000,
  image: "https://example.com/cerave-cleanser.webp",
  imageAlt: "CeraVe Hydrating Cleanser 236 ml bottle",
  inStock: true,
  prescription: false,
  deal: false,
  live: true,
};

describe("product image display", () => {
  it("shows a named fallback visual when a product image cannot load", () => {
    render(<ProductVisual product={product} />);

    fireEvent.error(screen.getByRole("img", { name: "CeraVe Hydrating Cleanser 236 ml bottle" }));

    expect(screen.getByRole("img", { name: "CeraVe Hydrating Cleanser product image" })).toBeVisible();
    expect(screen.getByText("CeraVe Hydrating Cleanser")).toBeVisible();
  });
});
