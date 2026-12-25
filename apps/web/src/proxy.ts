import { NextResponse, type NextRequest } from "next/server";
import {
  MAINTENANCE_PATH,
  shouldRedirectToMaintenance,
} from "@/lib/maintenance";
import {
  apiOriginForImgSrc,
  buildContentSecurityPolicy,
} from "@/lib/security/content-security-policy";

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const isDev = process.env.NODE_ENV !== "production";
  const contentSecurityPolicy = buildContentSecurityPolicy({
    nonce,
    isDev,
    apiImgOrigin: apiOriginForImgSrc(),
  });

  if (shouldRedirectToMaintenance(request.nextUrl.pathname)) {
    const maintenanceUrl = request.nextUrl.clone();
    maintenanceUrl.pathname = MAINTENANCE_PATH;
    maintenanceUrl.search = "";
    const redirect = NextResponse.redirect(maintenanceUrl);
    redirect.headers.set("Content-Security-Policy", contentSecurityPolicy);
    return redirect;
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", contentSecurityPolicy);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  response.headers.set("Content-Security-Policy", contentSecurityPolicy);
  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!api|_next/static|_next/image|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
