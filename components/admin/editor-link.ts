"use client";

import { useEffect } from "react";

/** The id of the link that leads from a list to the editor of an entry, or to the one for a new entry. */
export const editorLink = (entry?: { id: string }) => (entry ? `edit-${entry.id}` : "new-entry");

/** For such a list: whoever comes back from an editor goes on at the link that led there. */
export function useBackFromEditor() {
  useEffect(() => {
    const link = document.getElementById(location.hash.slice(1));
    link?.focus({ preventScroll: true });
    link?.scrollIntoView({ block: "center" });
  }, []);
}
