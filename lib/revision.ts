import { createHash } from "node:crypto";
import { z, type ZodType } from "zod";
import { refuse } from "@/lib/audit-entities";

/**
 * Keeps two people from overwriting each other, in one of two ways.
 *
 * What is saved as a whole (a block, a post, an own block) has a revision: the
 * page hands it out, a save sends back the one it builds on, and is refused if
 * something else is stored by then.
 *
 * What is saved field by field (a card, a rule, a page's settings) needs none:
 * a save sends along what the fields it changes held when its sender saw them,
 * and is refused if one of them is different by then. Two people who change
 * different fields don't get in each other's way.
 */

const REFUSAL = "Somebody else has changed this in the meantime, so nothing was saved. Reload the page to see their version.";

/**
 * A fingerprint of what is stored, not a time: `updatedAt` also moves when a
 * neighbor does, and two saves can fall into one tick.
 */
export function revisionOf(stored: unknown): string {
  return createHash("sha256").update(typeof stored === "string" ? stored : JSON.stringify(stored)).digest("base64url").slice(0, 16);
}

/** To be called in the transaction that is about to store `next`. */
export function requireUnchanged({ stored, next, basedOn }: { stored: unknown; next: unknown; basedOn: string | undefined }) {
  if (basedOn === undefined || basedOn === revisionOf(stored)) return;
  // The answer to a save can get lost. The same text once more is a repetition, not a conflict.
  if (revisionOf(next) === revisionOf(stored)) return;
  refuse(REFUSAL, "changed_since");
}

/** The body of a request that saves something as a whole. */
export const withRevision = <Fields>(schema: ZodType<Fields>) => schema.and(z.object({ basedOn: z.string().max(100).optional() }));

const seenSchema = z.object({ was: z.record(z.string(), z.unknown()).optional() });

/** The body of a request that changes single fields, and may say in `was` what its sender saw in them. */
export const withSeen = <Fields>(schema: ZodType<Fields>) => schema.and(seenSchema);

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** To be called in the transaction that is about to store `next`. Fields that `was` doesn't mention are not compared. */
export function requireSeen({ stored, next, was = {} }: { stored: object; next: object; was: Record<string, unknown> | undefined }) {
  const [now, then] = [new Map(Object.entries(stored)), new Map(Object.entries(next))];
  const changed = Object.entries(was).some(([field, seen]) => then.has(field) && !same(now.get(field), seen) && !same(now.get(field), then.get(field)));
  if (changed) refuse(REFUSAL, "changed_since");
}
