"use client";

import { lazy, Suspense, useEffect, type ReactNode } from "react";
import { useEditMode } from "@/components/admin/edit-mode-context";
import type { ClientBlock, ReferenceData } from "@/components/blocks/types";

// The editors are loaded when edit mode is switched on. A plain import here would put them into the
// download of every page, because the page's script is one bundle no matter who is looking at it.
const loadEditors = () => import("@/components/pages/page-blocks");
const AdminLayer = lazy(loadEditors);

/** The finished page as `children`; in edit mode, the editors in its place. A hidden page also gets a button to publish it. */
export function EditablePage({ children, ...page }: { pageId: string; published: boolean; blocks: ClientBlock[]; references: ReferenceData; children: ReactNode }) {
  const { editMode } = useEditMode();
  // Only admins get this component, so fetching the editors early makes the switch quick and costs visitors nothing.
  useEffect(() => void loadEditors(), []);
  if (!editMode && page.published) return children;
  return (
    <Suspense fallback={children}>
      <AdminLayer editMode={editMode} {...page}>
        {children}
      </AdminLayer>
    </Suspense>
  );
}
