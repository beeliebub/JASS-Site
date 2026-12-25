"use client";

import { EditableText } from "@/components/admin/editable-text";
import { useChanges } from "@/components/admin/use-changes";
import { saveFields } from "@/lib/api-client";

/** EditableText for the texts shared by the whole site (server name, tagline, address). */
export function EditableContent({ contentKey, value: stored, label, wraps }: { contentKey: string; value: string; label: string; wraps?: boolean }) {
  const [value, change] = useChanges(stored);
  return <EditableText value={value} label={label} wraps={wraps} onSave={(next) => change(() => next, () => saveFields(`/api/content/${encodeURIComponent(contentKey)}`, { value: next }, { value }))} />;
}
