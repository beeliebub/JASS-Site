const DAY = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });

/** "May 1, 2026". A post is dated with a day, not a moment, so the day must not
 * depend on where the server or the reader is. */
export function formatDay(date: Date): string {
  return DAY.format(date);
}

/** Whether a post waits for its day. The time doesn't count: a new one has that of its author's clock, which can be a little ahead. */
export const isOnLaterDay = (publishedAt: Date, now: Date) => publishedAt.toISOString().slice(0, 10) > now.toISOString().slice(0, 10);
