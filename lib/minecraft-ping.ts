import { connect } from "node:net";
import { z } from "zod";
import type { ResolvedServer } from "@/lib/server-status-target";

/**
 * Asks a Minecraft: Java Edition server how many people play, the way the game
 * does it for its list of servers ("Server List Ping").
 *
 * Whoever runs that server decides what comes back. So the answer is limited
 * in size, the caller limits the time, and only two checked numbers leave
 * this file.
 */

/** A text of this protocol has up to 32767 characters, of up to three bytes each. */
const MAX_ANSWER_BYTES = 100_000;

/** Every version answers this question. The number only has to be one that exists; this is 1.8. */
const PROTOCOL_VERSION = 47;

/** Servers may leave the numbers out, and some send odd ones. They are online all the same. */
const count = z.int().min(0).catch(0);
const answerSchema = z.object({ players: z.object({ online: count, max: count }).catch({ online: 0, max: 0 }) });

const failure = (code: string, message: string) => Object.assign(new Error(message), { code });

const varInt = (value: number): number[] => (value < 0x80 ? [value] : [(value & 0x7f) | 0x80, ...varInt(value >>> 7)]);
const packet = (content: number[]) => Buffer.from([...varInt(content.length), ...content]);

function question(name: string, port: number): Buffer {
  const host = Buffer.from(name);
  const handshake = packet([0, ...varInt(PROTOCOL_VERSION), ...varInt(host.length), ...host, port >> 8, port & 0xff, 1]);
  return Buffer.concat([handshake, packet([0])]);
}

/** The number at `start`, or null as long as some of it is missing. */
function readVarInt(bytes: Buffer, start: number): { value: number; end: number } | null {
  let value = 0;
  for (let index = 0; index < 5; index++) {
    if (start + index >= bytes.length) return null;
    const byte = bytes[start + index];
    value += (byte & 0x7f) * 2 ** (7 * index);
    if (byte < 0x80) return { value, end: start + index + 1 };
  }
  throw new Error("A number has more than five bytes.");
}

/** The text of the answer, or null as long as some of it is missing. */
function readText(bytes: Buffer): string | null {
  const size = readVarInt(bytes, 0);
  const id = size && readVarInt(bytes, size.end);
  if (id && id.value !== 0) throw new Error("This is no status.");
  const length = id && readVarInt(bytes, id.end);
  if (!length) return null;
  const end = length.end + length.value;
  if (end > MAX_ANSWER_BYTES) throw new Error("The answer is too long.");
  return bytes.length < end ? null : bytes.toString("utf8", length.end, end);
}

/** Rejects with an error that has a `code`, or with several of them if the server has several addresses. */
export function askForPlayers({ name, port, addresses }: ResolvedServer, signal: AbortSignal): Promise<{ online: number; max: number }> {
  return new Promise((resolve, reject) => {
    const received = Buffer.alloc(MAX_ANSWER_BYTES);
    let size = 0;
    const socket = connect({
      host: name,
      port,
      signal,
      // The addresses that were checked, whatever the name stands for by now.
      lookup: (_name, _options, done) => done(null, addresses),
      // Node.js would go on to the next address after a quarter of a second, too early for a server on the other side of the world.
      autoSelectFamilyAttemptTimeout: 1_000,
    });
    socket.on("connect", () => socket.write(question(name, port)));
    socket.on("data", (chunk) => {
      size += chunk.copy(received, size);
      try {
        const text = readText(received.subarray(0, size));
        if (text === null) return;
        resolve(answerSchema.parse(JSON.parse(text)).players);
      } catch {
        reject(failure("EBADMSG", "It doesn't answer like a Minecraft: Java Edition server."));
      }
      socket.destroy();
    });
    socket.on("error", (error) => reject(signal.aborted ? failure("ETIMEDOUT", "It didn't answer in time.") : error));
    socket.on("close", () => reject(failure("ECONNRESET", "It closed the connection without an answer.")));
  });
}
