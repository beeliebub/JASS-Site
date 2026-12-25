"use client";

import { useEditMode } from "@/components/admin/edit-mode-context";

/** Switches the page between what visitors see and its editors. */
export function EditModeToggle() {
  const { editMode, isAdmin, editingEnabled, switching, toggle } = useEditMode();
  if (!isAdmin) return null;
  return (
    <button type="button" role="switch" aria-checked={editMode} aria-busy={switching} disabled={!editingEnabled} onClick={toggle} title={editingEnabled ? undefined : "The owner has locked all changes under Admin > Settings."} className="switch">
      <span className="switch__track" aria-hidden />
      {editingEnabled ? "Edit" : "Locked"}
    </button>
  );
}
