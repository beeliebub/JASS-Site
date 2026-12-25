import { NextResponse } from "next/server";
import type { ZodError } from "zod";

/**
 * The one shape of every answer under app/api/:
 *   success -> { data: T }
 *   error   -> { error: { code, message, details? } }
 * `code` is a stable, lowercase snake_case string clients can switch on;
 * `message` is safe to show a human; `details` carries field-level Zod
 * validation errors when present.
 */

export type FieldError = {
  field: string;
  message: string;
  code: string;
};

export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    details?: FieldError[];
  };
};

// Answers depend on who asks and on what is stored right now, so nothing between here and the browser may keep one.
const FRESH = { "Cache-Control": "no-store" };

export function apiSuccess<T>(data: T, init?: { status?: number; headers?: Record<string, string> }) {
  return NextResponse.json({ data }, { status: init?.status ?? 200, headers: { ...FRESH, ...init?.headers } });
}

export function apiError(status: number, code: string, message: string, details?: FieldError[]) {
  const body: ApiErrorBody = { error: { code, message, ...(details ? { details } : {}) } };
  return NextResponse.json(body, { status, headers: FRESH });
}

export function unauthorized(message = "You are no longer signed in, or your account is not allowed to do this. Sign in again in another tab, then try once more.") {
  return apiError(401, "unauthorized", message);
}

export function editingDisabled() {
  return apiError(403, "site_editing_disabled", "All changes are locked. An owner or developer can unlock the site under Admin > Settings.");
}

export function notFound(resource: string) {
  return apiError(404, "not_found", `${resource} not found.`);
}

export function badRequest(message: string) {
  return apiError(400, "bad_request", message);
}

export function rateLimited(message = "Too many requests. Please try again later.") {
  return apiError(429, "rate_limited", message);
}

export function conflict(message: string) {
  return apiError(409, "conflict", message);
}

/** What is wrong, in a sentence for people: the site's forms show nothing else of an answer. */
function explain(issues: ZodError["issues"]): string {
  // The rules with a check of their own bring such a sentence along.
  const own = issues.find((issue) => issue.code === "custom" || (issue.code === "invalid_format" && issue.format === "regex"));
  if (own) return own.message;

  const [issue] = issues;
  const field = issue.path.findLast((part) => typeof part === "string");
  // "buttonLabel" is "button label" to people.
  const where = field ? ` in "${field.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`)}"` : "";
  if (issue.code === "too_big" && issue.origin === "string") return `The text${where} is too long. At most ${issue.maximum.toLocaleString("en-US")} characters fit.`;
  if (issue.code === "too_big" && issue.origin === "array") return `There are too many entries${where}. At most ${issue.maximum} fit.`;
  if (issue.code === "too_small" && issue.origin === "string") {
    return issue.minimum > 1 ? `The text${where} is too short. It needs at least ${issue.minimum} characters.` : `Something is still empty${where}.`;
  }
  if (issue.code === "invalid_format" && issue.format === "email") return "That is not an e-mail address.";
  return `Something is missing or not allowed${where}.`;
}

export function validationError(error: ZodError) {
  const details: FieldError[] = error.issues.map((issue) => ({
    field: issue.path.join(".") || "(root)",
    message: issue.message,
    code: issue.code,
  }));
  return apiError(400, "validation_error", explain(error.issues), details);
}

/** `doing` is for the log, which otherwise doesn't say what part of the site the error belongs to. */
export function internalError(error: unknown, doing: string) {
  console.error(`Error while ${doing}:`, error);
  return apiError(500, "internal_error", "The site has a problem. Try again in a moment.");
}

/** For a change that is stored as a whole or not at all, so that whoever made it knows which of the two it was. */
export function notSaved(error: unknown, doing: string) {
  console.error(`Error while ${doing}:`, error);
  // Prisma passes on what SQLite said in one place or another, depending on when it happened.
  const cause = `${error} ${JSON.stringify((error as { meta?: unknown } | null)?.meta)}`;
  if (/SQLITE_FULL|ENOSPC/.test(cause)) {
    return apiError(507, "no_space", "Nothing was saved, because the server has no space left. Whoever runs it has to make room first.");
  }
  if (/SQLITE_BUSY|SocketTimeout/.test(cause)) return apiError(503, "busy", "Nothing was saved, because the site is busy with something else. Try again in a moment.");
  return apiError(500, "internal_error", "The site has a problem, so nothing was saved. Try again in a moment.");
}
