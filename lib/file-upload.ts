import "server-only";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as NodeReadableStream } from "node:stream/web";
import { apiError, badRequest, notSaved } from "@/lib/api-response";
import type { HistoryContext } from "@/lib/audit-entities";
import type { TxClient } from "@/lib/audit-log";
import { changeResponse } from "@/lib/change-response";

/**
 * Receiving a file as the raw body of a request and keeping it under the
 * SHA-1 of its content. The file is written to disk piece by piece, so that a
 * large one never sits in memory, and only gets its final name together with
 * the row that describes it.
 */

/** Enough to recognize every file format the site takes. */
const HEAD_BYTES = 12;

export type ReceivedFile<Kind> = { sha1: string; size: number; kind: Kind };

type UploadOptions<Kind, Row> = {
  /** What is uploaded, for messages: "Picture". */
  name: string;
  maxBytes: number;
  /** Must be in the folder of the final path, where a move is a mere renaming. */
  tempPath: string;
  /** Tells from the first bytes of a file what it is; null refuses it. The
   * name and type a browser sends along are only claims. */
  recognize(head: Buffer): Kind | null;
  unrecognized: string;
  /** Looks at the whole file, where its first bytes don't say enough, and returns what is wrong with it. */
  findProblem?(path: string, size: number): Promise<string | null>;
  finalPath(file: ReceivedFile<Kind>): string;
  /** Finds or creates the row for the file. */
  record(tx: TxClient, file: ReceivedFile<Kind>, ctx: HistoryContext): Promise<Row>;
};

class RejectedFile extends Error {
  constructor(readonly response: Response) {
    super("The uploaded file was refused.");
  }
}

async function receive<Kind, Row>(body: ReadableStream<Uint8Array>, options: UploadOptions<Kind, Row>): Promise<ReceivedFile<Kind>> {
  const { name, maxBytes, tempPath, recognize, unrecognized } = options;
  const hash = crypto.createHash("sha1");
  let size = 0;
  let head = Buffer.alloc(0);
  let kind: Kind | null = null;

  await pipeline(
    Readable.fromWeb(body as NodeReadableStream<Uint8Array>),
    async function* (chunks: AsyncIterable<Buffer>) {
      for await (const chunk of chunks) {
        size += chunk.length;
        // The announced length was checked before, but only this one is real.
        if (size > maxBytes) throw new RejectedFile(tooLarge(name, maxBytes));
        if (head.length < HEAD_BYTES) {
          head = Buffer.concat([head, chunk]);
          kind = recognize(head);
        }
        // A file of a wrong kind is read to its end, but not kept. Cutting it off can cost the sender the
        // answer, and Node.js reports an error of its own if that happens just before the end.
        if (kind === null && head.length >= HEAD_BYTES) continue;
        hash.update(chunk);
        yield chunk;
      }
      if (kind === null) throw new RejectedFile(apiError(400, "unsupported_file", unrecognized));
    },
    fs.createWriteStream(tempPath, { flags: "wx" }),
  );
  return { sha1: hash.digest("hex"), size, kind: kind as Kind };
}

function tooLarge(name: string, maxBytes: number): Response {
  return apiError(413, "payload_too_large", `${name} not stored: the file is larger than ${maxBytes / 1024 / 1024} MB.`);
}

export async function uploadResponse<Kind, Row extends object>(req: Request, options: UploadOptions<Kind, Row>): Promise<Response> {
  const { name, maxBytes, tempPath, findProblem, finalPath, record } = options;
  if (!req.body) return badRequest("The request contains no file.");
  if (Number(req.headers.get("content-length")) > maxBytes) return tooLarge(name, maxBytes);

  let added: string | null = null;
  try {
    fs.mkdirSync(path.dirname(tempPath), { recursive: true });
    const file = await receive(req.body, options);
    const problem = await findProblem?.(tempPath, file.size);
    if (problem) return apiError(400, "unsupported_file", problem);
    const response = await changeResponse(
      name,
      async (tx, ctx) => {
        const row = await record(tx, file, ctx);
        const target = finalPath(file);
        const isNew = !fs.existsSync(target);
        // Without waiting, and last: while a transaction waits for anything but
        // the database, other requests' writes end up in it.
        fs.renameSync(tempPath, target);
        if (isNew) added = target;
        return row;
      },
      { status: 201 },
    );
    if (response.ok) added = null;
    return response;
  } catch (error) {
    if (error instanceof RejectedFile) return error.response;
    // Canceled, or the connection is gone. That is no fault of the site, and nobody is left to read an answer.
    if (req.signal.aborted) return badRequest("The upload was cut off.");
    return notSaved(error, `storing: ${name}`);
  } finally {
    // Whatever is left here belongs to an upload that has not worked out.
    for (const leftover of [tempPath, added]) {
      if (leftover) await fs.promises.rm(leftover, { force: true }).catch((error) => console.error(`Could not remove ${leftover}:`, error));
    }
  }
}
