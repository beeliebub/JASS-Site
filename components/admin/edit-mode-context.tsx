"use client";

import { createContext, useCallback, useContext, useMemo, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";

type EditModeContextValue = {
  /** True only when the viewer is an admin AND has flipped the toggle on. */
  editMode: boolean;
  /** True whenever the viewer has an admin session, regardless of toggle state. */
  isAdmin: boolean;
  /** False when the OWNER has engaged the site-wide content-editing lock. */
  editingEnabled: boolean;
  /** True while the page is being switched between its two forms. */
  switching: boolean;
  toggle: () => void;
};

const EditModeContext = createContext<EditModeContextValue | null>(null);

/**
 * Provides global edit-mode state. `isAdmin` comes from the server session
 * (app/layout.tsx) and is the only thing that can ever unlock `editMode` —
 * a non-admin flipping client state can never get `editMode: true` here,
 * since `toggle` is a no-op when `isAdmin` is false. This is a UX gate only;
 * every mutation route re-checks the session server-side (see
 * lib/auth-guard.ts), so this component leaking would not be a security bug.
 */
export function EditModeProvider({
  isAdmin,
  editingEnabled,
  children,
}: {
  isAdmin: boolean;
  editingEnabled: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(false);
  const [switching, startSwitch] = useTransition();

  // Fresh data in both directions: editing starts from what is stored now, not from what was stored when the
  // page was opened, and leaving edit mode shows the finished page only once it contains the latest changes.
  const toggle = useCallback(() => {
    if (!isAdmin || !editingEnabled) return;
    startSwitch(() => {
      // Without a connection a refresh would replace the page, and every unsaved text on it, with the browser's error page.
      if (navigator.onLine) router.refresh();
      setEnabled((v) => !v);
    });
  }, [isAdmin, editingEnabled, router]);

  const value = useMemo<EditModeContextValue>(
    () => ({ editMode: isAdmin && editingEnabled && enabled, isAdmin, editingEnabled, switching, toggle }),
    [isAdmin, editingEnabled, enabled, switching, toggle],
  );

  return <EditModeContext.Provider value={value}>{children}</EditModeContext.Provider>;
}

export function useEditMode(): EditModeContextValue {
  const ctx = useContext(EditModeContext);
  if (!ctx) {
    throw new Error("useEditMode must be used within an EditModeProvider");
  }
  return ctx;
}
