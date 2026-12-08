export function apiOriginForImgSrc(
  raw = process.env.NEXT_PUBLIC_API_URL,
): string | null {
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

export function buildContentSecurityPolicy(input: {
  nonce: string;
  isDev: boolean;
  apiImgOrigin?: string | null;
}): string {
  const scriptSrc = input.isDev
    ? `script-src 'self' 'nonce-${input.nonce}' 'strict-dynamic' 'unsafe-eval'`
    : `script-src 'self' 'nonce-${input.nonce}' 'strict-dynamic'`;
  const connectSrc = input.isDev
    ? "connect-src 'self' http://localhost:3001 https:"
    : "connect-src 'self' https:";
  const imgSrc = ["img-src 'self' data: blob:", input.apiImgOrigin]
    .filter(Boolean)
    .join(" ");

  return [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    imgSrc,
    "font-src 'self' data:",
    connectSrc,
    "object-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    ...(input.isDev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}
