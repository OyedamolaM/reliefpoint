import "@tanstack/react-start/server-only";

export function skipLocalAuthenticator(request: Request): boolean {
  if (
    process.env["NODE_ENV"] !== "development" ||
    process.env["LOCAL_SKIP_MFA"] !== "true" ||
    process.env["VERCEL"] ||
    process.env["CF_PAGES"]
  )
    return false;
  try {
    const origin = new URL(process.env["APP_ORIGIN"] ?? "");
    const url = new URL(request.url);
    return (
      origin.origin === url.origin &&
      origin.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname)
    );
  } catch {
    return false;
  }
}
