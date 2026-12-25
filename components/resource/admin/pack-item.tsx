import { DeleteButton } from "@/components/admin/list-controls";
import { Item } from "@/components/admin/page-parts";
import type { ManagedPack } from "@/components/resource/admin/managed-pack";
import { ServerLines } from "@/components/resource/admin/server-lines";
import { LocalTime } from "@/components/ui/local-time";
import { formatBytes } from "@/lib/format";

type PackItemProps = {
  pack: ManagedPack;
  /** The one that players get on this page. */
  offered: boolean;
  deleteId: string;
  locked: boolean;
  /** Left out where there is no newer version that it could be the old one of. */
  onMark?: (active: boolean) => void;
  onDelete: () => void;
};

export function PackItem({ pack, offered, deleteId, locked, onMark, onDelete }: PackItemProps) {
  const { filename, size, uploadedAt, active, missing } = pack;
  return (
    <Item
      title={filename}
      details={
        <>
          <span>{formatBytes(size)}</span>
          <LocalTime iso={uploadedAt} />
          {offered && <span>Players get this one here</span>}
          {missing && <span className="font-semibold text-danger">File missing</span>}
        </>
      }
      actions={
        <>
          {onMark && (
            <label className="check min-h-9 items-center pr-3 text-sm pointer-coarse:min-h-11">
              <input type="checkbox" checked={!active} disabled={locked} onChange={(event) => onMark(!event.target.checked)} className="translate-y-0!" />
              <span>
                Old version<span className="sr-only">: “{filename}”</span>
              </span>
            </label>
          )}
          <DeleteButton id={deleteId} label={`Delete “${filename}”`} disabled={locked} onClick={onDelete} />
        </>
      }
    >
      {missing ? (
        <p>The file is no longer on the server, so nobody can load this pack. Upload the same file again, and its lines work as before. Or delete it here.</p>
      ) : (
        !offered && (
          <details>
            <summary className="cursor-pointer py-2 text-sm font-semibold pointer-coarse:py-3">
              Lines for the Minecraft server<span className="sr-only">, “{filename}”</span>
            </summary>
            <div className="mt-2">
              <ServerLines pack={pack} />
            </div>
          </details>
        )
      )}
    </Item>
  );
}
