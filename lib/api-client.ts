/** What one of the site's own routes said when it refused something. */
export class ApiError extends Error {
  constructor(
    message: string,
    /** The route's `error.code`, or null if the answer didn't come from a route at all. */
    readonly code: string | null = null,
  ) {
    super(message);
  }
}

type Refusal = { error?: { code?: string; message?: string } } | null;

const TROUBLE = "The site has a problem. Try again in a moment.";

/** Calls one of the site's own routes and returns its `data`. */
export async function callApi<T = unknown>(
  url: string,
  { method = "GET", body }: { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown } = {},
): Promise<T> {
  const { data } = await fetchJson<{ data?: T }>(url, {
    method,
    ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  // Every route of the site answers with `data`. Whatever has none comes from something in between, and nothing was saved.
  if (data === undefined) throw new ApiError(TROUBLE);
  return data;
}

/**
 * Changes some fields of a stored thing. `seen` is that thing as its editor
 * was opened on it: the route refuses the change if somebody else has changed
 * one of these fields since (lib/revision.ts).
 */
export function saveFields<T = unknown>(url: string, changes: object, seen: object): Promise<T> {
  const before = new Map(Object.entries(seen));
  const was = Object.fromEntries(Object.keys(changes).map((field) => [field, before.get(field) ?? null]));
  return callApi<T>(url, { method: "PUT", body: { ...changes, was } });
}

/** Sends a request and reads the JSON it is answered with. Whatever goes wrong on the way ends in a sentence for people. */
export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new ApiError("The site did not answer. Check your connection and try again.");
  }
  const answer: unknown = await response.json().catch(() => null);
  // Something in between can answer in the site's place, such as the sign-in page of a hotel's Wi-Fi: "OK", but not JSON.
  if (!response.ok || answer === null) {
    const refusal = answer as Refusal;
    throw new ApiError(refusal?.error?.message ?? TROUBLE, refusal?.error?.code);
  }
  return answer as T;
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : "That did not work. Try again.");
