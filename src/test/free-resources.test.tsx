import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { render } from "./render";
import { FreeResources } from "@/components/free-resources";

const state = vi.hoisted(() => ({ notifyError: vi.fn() }));
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  notifyError: state.notifyError,
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  state.notifyError.mockReset();
});

describe("free resources", () => {
  it("collects a full name and contact details before downloading a PDF", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(new Blob(["pdf"], { type: "application/pdf" }), {
        headers: { "Content-Type": "application/pdf" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: vi.fn(() => "blob:guide"),
    });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: vi.fn() });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    render(<FreeResources />);
    fireEvent.click(screen.getAllByRole("button", { name: "Get the free guide" })[0]!);
    fireEvent.change(screen.getByLabelText("Full name"), {
      target: { value: "Amina Yusuf" },
    });
    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "person@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Phone number"), {
      target: { value: "+234 706 123 4567" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Download guide" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    const [, request] = fetchMock.mock.calls[0]!;
    expect(request).toMatchObject({ method: "POST" });
    expect(JSON.parse(request.body as string)).toEqual({
      resource: "medicine-list",
      name: "Amina Yusuf",
      email: "person@example.com",
      phone: "+234 706 123 4567",
    });
    expect(click).toHaveBeenCalledOnce();
    expect(URL.createObjectURL).toHaveBeenCalledOnce();
  });
});
