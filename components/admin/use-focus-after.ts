"use client";

import { useCallback, useLayoutEffect, useRef } from "react";

/**
 * For lists whose rows go away or move to another place while one of their
 * buttons has the focus. Takes the id of the element that gets the focus as
 * soon as `rows` has changed.
 */
export function useFocusAfter(rows: unknown) {
  const next = useRef<string | null>(null);
  // An ordinary effect can still be waiting when somebody presses the next button. It would give the focus to an
  // element of the old list, which goes away with the change.
  useLayoutEffect(() => {
    const element = next.current && document.getElementById(next.current);
    if (!element) return;
    next.current = null;
    element.focus({ preventScroll: true });
  }, [rows]);
  return useCallback((id: string | null) => {
    next.current = id;
  }, []);
}
