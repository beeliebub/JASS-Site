import type { ZodType } from "zod";
import { apiError, badRequest, validationError } from "@/lib/api-response";

const MAX_JSON_BYTES = 1024 * 1024;

/** The body as text, or null once more bytes arrive than allowed.
 * Content-Length may be missing or wrong, so the bytes themselves count. */
export async function readText(req: Request, maxBytes: number): Promise<string | null> {
  if (Number(req.headers.get("content-length")) > maxBytes) return null;
  if (!req.body) return "";

  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of req.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.byteLength;
    if (size > maxBytes) return null;
    chunks.push(chunk);
  }
  // Some editors put a mark at the beginning of a file that JSON.parse can't read. The decoder leaves it out.
  return new TextDecoder().decode(Buffer.concat(chunks));
}

/** The checked JSON body of a request, or the answer that refuses it. */
export async function readBody<T>(req: Request, schema: ZodType<T>, maxBytes = MAX_JSON_BYTES): Promise<T | Response> {
  const text = await readText(req, maxBytes);
  if (text === null) return apiError(413, "payload_too_large", `The request is larger than ${maxBytes / 1024} KiB.`);

  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return badRequest("Request body must be valid JSON.");
  }
  const parsed = await schema.safeParseAsync(json);
  return parsed.success ? parsed.data : validationError(parsed.error);
}
