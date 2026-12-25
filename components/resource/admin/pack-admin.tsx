"use client";

import { startTransition, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useEditMode } from "@/components/admin/edit-mode-context";
import { LockedNotice } from "@/components/admin/locked-notice";
import { AdminSection, ItemList } from "@/components/admin/page-parts";
import { useToast } from "@/components/admin/toast";
import { ignoreFailure, useChanges } from "@/components/admin/use-changes";
import { useFocusAfter } from "@/components/admin/use-focus-after";
import type { ManagedPack } from "@/components/resource/admin/managed-pack";
import { PackItem } from "@/components/resource/admin/pack-item";
import { PackUpload } from "@/components/resource/admin/pack-upload";
import { ServerLines } from "@/components/resource/admin/server-lines";
import { useConfirm } from "@/components/ui/dialog";
import { callApi } from "@/lib/api-client";

const UPLOAD_ID = "resource-pack-upload";
const LINES_ID = "resource-pack-lines";
const deleteId = (pack: ManagedPack | undefined) => (pack ? `delete-${pack.id}` : UPLOAD_ID);
const isLocal = ({ downloadUrl }: ManagedPack) => /^https?:\/\/(localhost|127\.)/.test(downloadUrl);

/** The part of /resource for admins: upload a pack, and tell the Minecraft server about it. */
export function PackAdmin({ packs: stored }: { packs: ManagedPack[] }) {
  const router = useRouter();
  const [packs, change] = useChanges(stored);
  const { editingEnabled } = useEditMode();
  const { showSuccess } = useToast();
  const confirm = useConfirm();
  const focusAfter = useFocusAfter(packs);
  const offered = packs.find(({ missing }) => !missing);

  // After an upload, the next thing to do is to copy the new lines.
  const showLines = useRef(false);
  useEffect(() => {
    if (!showLines.current) return;
    showLines.current = false;
    document.getElementById(LINES_ID)?.focus();
  }, [stored]);

  function uploaded() {
    showSuccess("The pack is uploaded. Now give its lines to the Minecraft server.");
    showLines.current = true;
    startTransition(() => router.refresh());
  }

  const mark = (pack: ManagedPack, active: boolean) =>
    change(
      (list) => list.map((other) => (other.id === pack.id ? { ...other, active } : other)),
      () => callApi(`/api/resource-pack/${pack.id}`, { method: "PATCH", body: { active } }),
    );

  async function remove(pack: ManagedPack) {
    const index = packs.indexOf(pack);
    const next = packs.find((other) => !other.missing && other !== pack);
    const sure = await confirm({
      title: `Delete “${pack.filename}”?`,
      text: (
        <>
          <p>It can’t be brought back. If its lines are still on the Minecraft server, players can’t load the pack there anymore.</p>
          {pack === offered && <p>{next ? `Players then get “${next.filename}” on this page.` : "Players then find no pack on this page."}</p>}
        </>
      ),
      action: "Delete pack",
      danger: true,
    });
    if (!sure) return;
    focusAfter(deleteId(packs[index + 1] ?? packs[index - 1]));
    ignoreFailure(
      change(
        (list) => list.filter(({ id }) => id !== pack.id),
        () => callApi(`/api/resource-pack/${pack.id}`, { method: "DELETE" }),
        "Deleted",
      ),
    );
  }

  return (
    <>
      <p className="note-bar border-t">Only admins see this part of the page.</p>
      <div className="wrap admin">
        <LockedNotice />
        <div id={UPLOAD_ID} tabIndex={-1}>
          <AdminSection
            title="Upload a pack"
            text={
              packs.length > 0
                ? "A new pack replaces the old one on this page. The old one stays in the list below, and the Minecraft server keeps offering it until you change its lines."
                : "Players can download it on this page as soon as it is uploaded."
            }
          >
            <PackUpload packs={packs} locked={!editingEnabled} onUploaded={uploaded} />
          </AdminSection>
        </div>

        {offered && (
          <AdminSection
            title="Lines for the Minecraft server"
            text="With these, the server offers the pack to players who join. Put them into its file server.properties, in place of the lines that start the same way, and restart the server. They change with every upload."
          >
            <div className="flex flex-col gap-3">
              <p className="font-semibold wrap-anywhere">{offered.filename}</p>
              <ServerLines pack={offered} copyId={LINES_ID} />
              {isLocal(offered) && <p className="field__note">This site runs on your own computer, so only a Minecraft server on the same computer can use these lines.</p>}
            </div>
          </AdminSection>
        )}

        {packs.length > 0 && (
          <AdminSection title="All packs" text={packs.length > 1 ? "Newest first. “Old version” is a mark for staff: players don’t see it, and it changes nothing." : undefined}>
            <ItemList label="Resource packs">
              {packs.map((pack) => (
                <PackItem
                  key={pack.id}
                  pack={pack}
                  offered={pack === offered}
                  deleteId={deleteId(pack)}
                  locked={!editingEnabled}
                  onMark={packs.length > 1 || !pack.active ? (active) => ignoreFailure(mark(pack, active)) : undefined}
                  onDelete={() => void remove(pack)}
                />
              ))}
            </ItemList>
          </AdminSection>
        )}
      </div>
    </>
  );
}
