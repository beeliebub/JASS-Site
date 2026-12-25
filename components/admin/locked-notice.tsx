"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useEditMode } from "@/components/admin/edit-mode-context";
import { Notice } from "@/components/admin/page-parts";

/** Stands above everything that can't be changed while an owner has locked the site. `children` say how to unlock it. */
export function LockedNotice({ children }: { children?: ReactNode }) {
  const { editingEnabled } = useEditMode();
  if (editingEnabled) return null;
  return (
    <Notice tone="warning">
      <p>
        <strong>All changes are locked.</strong> You can look at everything, but nothing can be saved.{" "}
        {children ?? (
          <>
            An owner or developer can unlock the site under{" "}
            <Link href="/admin/settings#lock" className="link">
              Settings
            </Link>
            .
          </>
        )}
      </p>
    </Notice>
  );
}
