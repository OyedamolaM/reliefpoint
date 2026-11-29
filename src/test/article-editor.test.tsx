import { useState } from "react";
import { afterAll, afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ArticleEditor, articleDrafts, type ArticleDraft } from "@/components/article-editor";

const originalPoint = Object.getOwnPropertyDescriptor(document, "elementFromPoint");
const point = vi.fn();
const seed = () =>
  articleDrafts([
    { type: "paragraph", text: "First paragraph" },
    { type: "heading", text: "Second heading" },
    { type: "image", src: "https://example.com/photo.webp", alt: "Third picture" },
  ]);
function Harness({ disabled = false }: { disabled?: boolean }) {
  const [blocks, setBlocks] = useState<ArticleDraft[]>(seed);
  return (
    <>
      <ArticleEditor
        blocks={blocks}
        onChange={setBlocks}
        disabled={disabled}
        renderImage={(src, onChange) => (
          <>
            <input aria-label="Image source" readOnly value={src} />
            <button
              type="button"
              onClick={() => setTimeout(() => onChange("https://example.com/uploaded.webp"), 1)}
            >
              Finish image upload
            </button>
          </>
        )}
      />
      <output data-testid="order">{blocks.map((block) => block.type).join(",")}</output>
    </>
  );
}
beforeEach(() => {
  vi.stubGlobal(
    "PointerEvent",
    class extends MouseEvent {
      pointerId: number;
      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 1;
      }
    },
  );
  vi.stubGlobal(
    "requestAnimationFrame",
    vi.fn(() => 1),
  );
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  Object.defineProperty(document, "elementFromPoint", { configurable: true, value: point });
  point.mockReset();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
afterAll(() => {
  if (originalPoint) Object.defineProperty(document, "elementFromPoint", originalPoint);
  else Reflect.deleteProperty(document, "elementFromPoint");
});
function startDrag(handle: HTMLElement, target: HTMLElement, pointerType = "mouse") {
  Object.defineProperties(handle, {
    setPointerCapture: { configurable: true, value: vi.fn() },
    hasPointerCapture: { configurable: true, value: () => false },
    releasePointerCapture: { configurable: true, value: vi.fn() },
  });
  point.mockReturnValue(target);
  fireEvent.pointerDown(handle, { pointerId: 1, pointerType, button: 0, clientX: 20, clientY: 10 });
  fireEvent.pointerMove(handle, { pointerId: 1, pointerType, clientX: 20, clientY: 150 });
}
it("moves sections using a drag handle without losing text or image details", () => {
  render(<Harness />);
  const handle = screen.getByRole("button", { name: "Reorder paragraph 1" });
  startDrag(handle, screen.getByRole("button", { name: "Reorder image 3" }));
  fireEvent.pointerUp(handle, { pointerId: 1 });
  expect(screen.getByTestId("order")).toHaveTextContent("heading,image,paragraph");
  expect(screen.getByLabelText("paragraph 3")).toHaveValue("First paragraph");
  expect(screen.getByLabelText("heading 1")).toHaveValue("Second heading");
  expect(screen.getByLabelText("Image source")).toHaveValue("https://example.com/photo.webp");
  expect(screen.getByLabelText("Image description")).toHaveValue("Third picture");
  expect(screen.getByRole("status", { name: "Article order updates" })).toHaveTextContent(
    "paragraph moved to position 3 of 3.",
  );
});
it("supports touch dragging and leaves sections in place when a gesture is cancelled", () => {
  render(<Harness />);
  const handle = screen.getByRole("button", { name: "Reorder image 3" });
  const target = screen.getByRole("button", { name: "Reorder paragraph 1" });
  startDrag(handle, target, "touch");
  fireEvent.pointerCancel(handle, { pointerId: 1 });
  expect(screen.getByTestId("order")).toHaveTextContent("paragraph,heading,image");
  startDrag(handle, target, "touch");
  fireEvent.pointerUp(handle, { pointerId: 1, pointerType: "touch" });
  expect(screen.getByTestId("order")).toHaveTextContent("image,paragraph,heading");
});
it("cancels a drag with Escape", () => {
  render(<Harness />);
  const handle = screen.getByRole("button", { name: "Reorder paragraph 1" });
  startDrag(handle, screen.getByRole("button", { name: "Reorder image 3" }));
  fireEvent.keyDown(window, { key: "Escape" });
  fireEvent.pointerUp(handle, { pointerId: 1 });
  expect(screen.getByTestId("order")).toHaveTextContent("paragraph,heading,image");
  expect(screen.getByRole("status", { name: "Article order updates" })).toHaveTextContent(
    "Reordering cancelled.",
  );
});
it("does not reorder when dropped outside the article", () => {
  render(<Harness />);
  const handle = screen.getByRole("button", { name: "Reorder paragraph 1" });
  startDrag(handle, screen.getByRole("button", { name: "Reorder image 3" }));
  point.mockReturnValue(document.body);
  fireEvent.pointerMove(handle, { pointerId: 1, clientX: 500, clientY: 500 });
  fireEvent.pointerUp(handle, { pointerId: 1 });
  expect(screen.getByTestId("order")).toHaveTextContent("paragraph,heading,image");
});
it("supports arrow keys with stable focus, text editing, and move buttons", () => {
  render(<Harness />);
  fireEvent.change(screen.getByLabelText("paragraph 1"), { target: { value: "Edited text" } });
  const handle = screen.getByRole("button", { name: "Reorder paragraph 1" });
  handle.focus();
  fireEvent.keyDown(handle, { key: "ArrowDown" });
  expect(screen.getByTestId("order")).toHaveTextContent("heading,paragraph,image");
  expect(handle).toHaveFocus();
  expect(screen.getByLabelText("paragraph 2")).toHaveValue("Edited text");
  fireEvent.keyDown(handle, { key: "ArrowUp" });
  fireEvent.click(screen.getByRole("button", { name: "Move image 3 up" }));
  expect(screen.getByTestId("order")).toHaveTextContent("paragraph,image,heading");
  expect(screen.getByRole("button", { name: "Move paragraph 1 up" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Move heading 3 down" })).toBeDisabled();
});
it("keeps an upload attached to its image when sections move before it finishes", async () => {
  vi.useFakeTimers();
  render(<Harness />);
  fireEvent.click(screen.getByRole("button", { name: "Finish image upload" }));
  fireEvent.click(screen.getByRole("button", { name: "Move image 3 up" }));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1);
  });
  expect(screen.getByTestId("order")).toHaveTextContent("paragraph,image,heading");
  expect(screen.getByLabelText("Image source")).toHaveValue("https://example.com/uploaded.webp");
  expect(screen.getByLabelText("heading 3")).toHaveValue("Second heading");
});
it("adds and removes sections without changing the remaining content", () => {
  render(<Harness />);
  fireEvent.click(screen.getByRole("button", { name: "Add paragraph" }));
  fireEvent.change(screen.getByLabelText("paragraph 4"), { target: { value: "New paragraph" } });
  fireEvent.click(screen.getByRole("button", { name: "Remove heading 2" }));
  expect(screen.getByTestId("order")).toHaveTextContent("paragraph,image,paragraph");
  expect(screen.getByLabelText("paragraph 3")).toHaveValue("New paragraph");
  expect(screen.getByLabelText("Image description")).toHaveValue("Third picture");
});
it("disables reordering while the form is busy", () => {
  render(<Harness disabled />);
  expect(screen.getByRole("button", { name: "Reorder paragraph 1" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Move paragraph 1 down" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Add heading" })).toBeDisabled();
});
