"use client";

import { useCallback, useRef } from "react";
import { ApiError } from "@/lib/api-client";

/**
 * Says for each save which stored version it builds on (see lib/revision.ts).
 *
 * That is the version the page shows, unless this page has saved the same
 * thing since: between the answer to a save and the reload of the page's data
 * the page still shows the version before. `replacedBy` remembers what the own
 * saves have turned each version into, so quick changes in a row build on each
 * other, while a version from somebody else is not in it and gets refused.
 */
export function useRevisions() {
  const replacedBy = useRef(new Map<string, string>());

  return useCallback(async <Saved extends { revision: string }>({ id, revision }: { id: string; revision: string }, save: (basedOn: string) => Promise<Saved>) => {
    const versions = replacedBy.current;
    const key = (version: string) => `${id} ${version}`;

    let basedOn = revision;
    for (let next = versions.get(key(basedOn)); next; next = versions.get(key(basedOn))) basedOn = next;

    try {
      const saved = await save(basedOn);
      // Changing something back leads to a version that was there before. It is
      // the newest one now, so nothing may follow it anymore.
      versions.delete(key(saved.revision));
      if (saved.revision !== basedOn) versions.set(key(basedOn), saved.revision);
      return saved;
    } catch (error) {
      if (error instanceof ApiError && error.code === "changed_since") versions.clear();
      throw error;
    }
  }, []);
}
