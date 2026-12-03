import { api, send, ClientError } from "./api";
export async function uploadFile<T>(
  kind: "media" | "prescription" | "payment" | "prescription_request" | "ebook",
  file: File,
  orderId?: string,
  trackingToken?: string,
  requestMetadata?: {
    name: string;
    email: string;
    phone: string;
    product_name: string;
    request_description: string;
  },
): Promise<T> {
  const isPrescription = kind === "prescription" || kind === "prescription_request";
  const isEbook = kind === "ebook";
  const limit = (isPrescription ? 5 : 10) * 1024 * 1024;
  if (!file.size || file.size > limit)
    throw new ClientError(`Choose a file up to ${isPrescription ? 5 : 10} MB.`, "FILE_SIZE", 400);
  if (
    ![
      "image/jpeg",
      "image/png",
      ...(isPrescription || isEbook ? ["application/pdf"] : []),
    ].includes(file.type) ||
    (isEbook && file.type !== "application/pdf")
  )
    throw new ClientError(
      isEbook
        ? "Choose a PDF ebook."
        : !isPrescription
          ? "Choose a JPEG or PNG photo."
          : "Choose a PDF, JPEG or PNG prescription.",
      "FILE_TYPE",
      400,
    );
  const ticket = await api<{ id: string; url: string }>("uploads/ticket", {
    method: "POST",
    headers: trackingToken ? { "X-Order-Token": trackingToken } : {},
    body: JSON.stringify({
      kind,
      size: file.size,
      mime: file.type,
      ...(orderId ? { order_id: orderId } : {}),
      ...(requestMetadata ? { request_metadata: requestMetadata } : {}),
    }),
  });
  let response: Response;
  try {
    response = await fetch(ticket.url, {
      method: "PUT",
      body: file,
      headers: { "Content-Type": file.type, "x-upsert": "false" },
      signal: AbortSignal.timeout(60000),
    });
  } catch {
    throw new ClientError(
      "Your upload was interrupted. Check your connection and select the file again.",
      "UPLOAD_INTERRUPTED",
      0,
    );
  }
  if (!response.ok)
    throw new ClientError(
      "We couldn’t upload this file. Please select it again.",
      "UPLOAD_FAILED",
      400,
    );
  return api<T>("uploads/finalize", {
    method: "POST",
    headers: trackingToken ? { "X-Order-Token": trackingToken } : {},
    body: JSON.stringify({ id: ticket.id }),
  });
}
