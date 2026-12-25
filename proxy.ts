import { createHash, randomBytes } from "node:crypto";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { auth } from "@/auth";
import { safeNextPath } from "@/lib/safe-redirect";
import { THEME_SCRIPT } from "@/lib/theme-script";

const THEME_SCRIPT_HASH = createHash("sha256").update(THEME_SCRIPT).digest("base64");

/**
 * Which code a page may run: scripts carrying the random word of this one
 * request, whatever those load, and the theme script. Anything that somebody
 * manages to smuggle into a page as text has neither.
 *
 * Next.js finds the word in the policy and puts it on its own scripts. That
 * only works for pages rendered on request, as all pages here are.
 */
function contentSecurityPolicy() {
  const nonce = randomBytes(16).toString("base64");
  // While developing, React needs eval for its error messages.
  const development = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' 'sha256-${THEME_SCRIPT_HASH}'${development}`,
    // Themes and tags carry their colors in style attributes, which can't have a nonce.
    "style-src 'self' 'unsafe-inline'",
    // Pictures may be linked from any address an admin chooses.
    "img-src 'self' data: https:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

function showPage(req: NextRequest) {
  const policy = contentSecurityPolicy();
  const headers = new Headers(req.headers);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

const showPageForAccount = auth((req) => {
  const { pathname, searchParams } = req.nextUrl;
  const isLoggedIn = Boolean(req.auth);

  if (pathname !== "/login" && !isLoggedIn) {
    const signIn = new URL("/login", req.nextUrl);
    // Leads on to the page they wanted, for example after their session has ended.
    signIn.searchParams.set("next", pathname + req.nextUrl.search);
    return NextResponse.redirect(signIn);
  }

  if (pathname === "/login" && isLoggedIn && searchParams.get("reauth") !== "1") {
    const nextValues = searchParams.getAll("next");
    const destination = safeNextPath(nextValues.length === 1 ? nextValues[0] : undefined);
    return NextResponse.redirect(new URL(destination, req.nextUrl));
  }

  return showPage(req);
});

export default function proxy(req: NextRequest, event: NextFetchEvent) {
  const { pathname } = req.nextUrl;
  const needsAccount = pathname === "/login" || pathname === "/admin" || pathname.startsWith("/admin/");
  // The type of `auth` describes its use in a route, where the second argument is another one.
  return needsAccount ? showPageForAccount(req, event as never) : showPage(req);
}

export const config = {
  // Every page. What the API and the static files answer is no document, and has its policy in next.config.ts.
  matcher: ["/((?!api/|_next/).*)"],
};
