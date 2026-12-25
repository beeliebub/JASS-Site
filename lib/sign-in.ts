import { ApiError, fetchJson } from "@/lib/api-client";

/**
 * Signing in and out from the browser, through the routes of Auth.js. Its own
 * functions for this leave the page for an error page when the site doesn't
 * answer, and with it goes whatever was typed.
 */
async function askAuth(action: "callback/credentials" | "signout", fields: Record<string, string>): Promise<string | null> {
  const { csrfToken } = await fetchJson<{ csrfToken: string }>("/api/auth/csrf");
  const { url } = await fetchJson<{ url: string }>(`/api/auth/${action}`, {
    method: "POST",
    // Asks for the next address as JSON. Otherwise it comes as a redirect, which fetch would follow.
    headers: { "X-Auth-Return-Redirect": "1" },
    body: new URLSearchParams({ ...fields, csrfToken, callbackUrl: "/" }),
  });
  const answer = new URL(url, window.location.href).searchParams;
  return answer.get("code") ?? answer.get("error");
}

function explain(problem: string): ApiError {
  switch (problem) {
    case "credentials":
      return new ApiError("That e-mail address and password don’t match an account.", problem);
    case "too_many_attempts":
      return new ApiError("Too many attempts. Wait 15 minutes, then try again.", problem);
    case "MissingCSRF":
      return new ApiError("Your browser did not send the cookie that signing in needs. Allow cookies for this site, then try again.");
    default:
      return new ApiError("The site has a problem. Try again in a moment.");
  }
}

/** Refused with the code `credentials` if the address or the password is wrong. */
export async function signInWithPassword(email: string, password: string): Promise<void> {
  const problem = await askAuth("callback/credentials", { email, password });
  if (problem) throw explain(problem);
}

export async function signOut(): Promise<void> {
  const problem = await askAuth("signout", {});
  if (problem) throw explain(problem);
}
