"use client";

import { startTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { useEditMode } from "@/components/admin/edit-mode-context";
import { LockedNotice } from "@/components/admin/locked-notice";
import { AdminPage, EmptyNote, Notice } from "@/components/admin/page-parts";
import { describePicture, type ManagedPicture } from "@/components/admin/pictures/managed-picture";
import { PictureCard } from "@/components/admin/pictures/picture-card";
import { usePictureUploads } from "@/components/admin/pictures/use-picture-uploads";
import { useToast } from "@/components/admin/toast";
import { ignoreFailure, useChanges } from "@/components/admin/use-changes";
import { useFocusAfter } from "@/components/admin/use-focus-after";
import { useUnsavedWarning } from "@/components/admin/use-unsaved-warning";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/dialog";
import { FileDrop } from "@/components/ui/file-button";
import { useLocalDay } from "@/components/ui/local-time";
import { ApiError, callApi, messageOf } from "@/lib/api-client";
import { countOf, formatBytes } from "@/lib/format";
import { IMAGE_TYPES } from "@/lib/upload-image";

const VIEWS = {
  all: { name: "All", shows: () => true },
  unused: { name: "Not used", shows: ({ places }: ManagedPicture) => places.length === 0 },
  missing: { name: "File missing", shows: ({ missing }: ManagedPicture) => missing },
};
type View = keyof typeof VIEWS;

const VIEWS_ID = "picture-views";
const deleteId = (picture: ManagedPicture | undefined) => (picture ? `delete-${picture.id}` : VIEWS_ID);
const requestDeletion = ({ id }: ManagedPicture) => callApi(`/api/uploads/images/${id}`, { method: "DELETE" });

/** /admin/images: every uploaded picture, and where it is used. */
export function PicturesAdmin({ pictures: stored }: { pictures: ManagedPicture[] }) {
  const router = useRouter();
  const [current, change] = useChanges(stored);
  // Those that "Delete all unused" has already dealt with, while it works through the others.
  const [gone, setGone] = useState<string[]>([]);
  const pictures = current.filter(({ id }) => !gone.includes(id));
  const { progress, refused, clearRefused, upload } = usePictureUploads(pictures);
  const { editingEnabled } = useEditMode();
  const { showError, showSuccess } = useToast();
  const confirm = useConfirm();
  const dayOf = useLocalDay();
  const focusAfter = useFocusAfter(pictures);
  const [view, setView] = useState<View>("all");
  const [clearing, setClearing] = useState<string | null>(null);
  const locked = !editingEnabled || clearing !== null;
  const shown = pictures.filter(VIEWS[view].shows);
  const unused = pictures.filter(VIEWS.unused.shows);
  useUnsavedWarning(progress !== null || clearing !== null);

  async function remove(picture: ManagedPicture) {
    const text = "Nothing on the site uses it. It can’t be brought back, not even by undoing an older change.";
    if (!(await confirm({ title: `Delete the ${describePicture(picture, dayOf(picture.uploadedAt))}?`, text, action: "Delete picture", danger: true }))) return;
    const deletable = shown.filter(VIEWS.unused.shows);
    const index = deletable.indexOf(picture);
    focusAfter(deleteId(deletable[index + 1] ?? deletable[index - 1]));
    ignoreFailure(
      change(
        (list) => list.filter(({ id }) => id !== picture.id),
        () => requestDeletion(picture),
        "Deleted",
      ),
    );
  }

  async function removeAllUnused() {
    const text = `Nothing on the site uses them, and they take up ${formatBytes(unused.reduce((sum, { size }) => sum + size, 0))}. They can’t be brought back, not even by undoing an older change.`;
    if (!(await confirm({ title: `Delete ${unused.length} unused pictures?`, text, action: `Delete ${unused.length} pictures`, danger: true }))) return;
    let deleted = 0;
    let problem: string | null = null;
    for (const picture of unused) {
      setClearing(`Deleting ${deleted + 1} of ${unused.length}…`);
      try {
        await requestDeletion(picture);
        deleted += 1;
        setGone((ids) => [...ids, picture.id]);
      } catch (error) {
        problem = messageOf(error);
        // One that is in use by now stays. Without a connection, the others would only fail one by one.
        if (error instanceof ApiError && error.code === null) break;
      }
    }
    setClearing(null);
    if (deleted > 0) startTransition(() => router.refresh());
    if (problem) showError(`${deleted} of ${unused.length} pictures were deleted. ${problem}`);
    else showSuccess(`${countOf(deleted, "picture")} deleted.`);
    document.getElementById(VIEWS_ID)?.focus();
  }

  return (
    <AdminPage title="Pictures" intro="Every uploaded picture, newest first, and where it is used. A picture that is in use can’t be deleted.">
      <LockedNotice />
      <div className="flex flex-col gap-4">
        <FileDrop accept={IMAGE_TYPES.join()} multiple disabled={locked || progress !== null} onFiles={(files) => void upload(files)} hint="PNG, JPEG, GIF or WebP, up to 10 MB each.">
          {progress ?? "Upload pictures"}
        </FileDrop>
        <p role="status" className="sr-only">
          {progress ?? clearing}
        </p>
        {refused.length > 0 && (
          <Notice tone="danger">
            <div role="alert">
              <p className="font-semibold">Not everything was uploaded:</p>
              <ul className="mt-1 list-disc pl-5 wrap-anywhere">
                {refused.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </div>
            <Button size="sm" variant="secondary" onClick={clearRefused}>
              Close
            </Button>
          </Notice>
        )}
      </div>

      {pictures.length === 0 ? (
        <EmptyNote>Nothing has been uploaded yet. Pictures that you add to a page or a news post show up here as well.</EmptyNote>
      ) : (
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div id={VIEWS_ID} tabIndex={-1} role="group" aria-label="Which pictures to show" className="pick">
              {(Object.keys(VIEWS) as View[]).map((name) => {
                const count = pictures.filter(VIEWS[name].shows).length;
                if (name === "missing" && count === 0) return null;
                return (
                  <button key={name} type="button" aria-pressed={view === name} onClick={() => setView(name)}>
                    {VIEWS[name].name} ({count})
                  </button>
                );
              })}
            </div>
            {unused.length > 1 && (
              <Button variant="secondary" disabled={locked} onClick={() => void removeAllUnused()}>
                {clearing ?? `Delete all ${unused.length} unused`}
              </Button>
            )}
          </div>
          {shown.length === 0 ? (
            <EmptyNote>{view === "unused" ? "Every picture is used somewhere." : "No file is missing."}</EmptyNote>
          ) : (
            <ul aria-label="Pictures" className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-3 xl:grid-cols-4">
              {shown.map((picture) => (
                <PictureCard key={picture.id} picture={picture} deleteId={deleteId(picture)} locked={locked} onDelete={() => void remove(picture)} />
              ))}
            </ul>
          )}
        </div>
      )}
    </AdminPage>
  );
}
