"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/** The reader's own time zone is only known in the browser. The server, and the browser's first look at its answer, take UTC. */
const useTimeZone = () => useSyncExternalStore<string | undefined>(never, () => undefined, () => "UTC");

/** Names the day of a moment, such as that of an upload: "May 1, 2026". A news post is dated with a day instead, see lib/format-date.ts. */
export function useLocalDay(): (iso: string) => string {
  const timeZone = useTimeZone();
  return (iso) => new Date(iso).toLocaleDateString("en-US", { dateStyle: "long", timeZone });
}

/** The day of a moment, and the time as well if it is to be `exact`. In UTC the time would mislead, so it only follows in the browser. */
export function LocalTime({ iso, exact = false }: { iso: string; exact?: boolean }) {
  const timeZone = useTimeZone();
  const timeStyle = exact && timeZone === undefined ? "short" : undefined;
  return <time dateTime={iso}>{new Date(iso).toLocaleString("en-US", { dateStyle: "long", timeStyle, timeZone })}</time>;
}
