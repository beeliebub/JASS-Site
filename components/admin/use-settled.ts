"use client";

import { useEffect, useState } from "react";

/** The value as it is once nothing has changed it for a moment. For work that would only disturb somebody who is typing. */
export function useSettled<Value>(value: Value, ms: number): Value {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}
