import { AdminSection, Notice } from "@/components/admin/page-parts";
import { buttonClass } from "@/components/ui/button";
import { LocalTime } from "@/components/ui/local-time";
import type { Backup, BackupState } from "@/lib/backups";
import { countOf, formatBytes } from "@/lib/format";

/** "7 daily, 2 from before an update" */
function countsOf({ daily, beforeUpdate, beforeRestore }: BackupState): string {
  const parts = [
    [daily, "daily"],
    [beforeUpdate, "from before an update"],
    [beforeRestore, "from before going back to a backup"],
  ] as const;
  return parts
    .filter(([count]) => count > 0)
    .map(([count, what]) => `${count} ${what}`)
    .join(", ");
}

const KINDS: Record<string, string> = { "before-update": "before an update", "before-restore": "before going back to a backup" };

const addressOf = ({ name }: Backup) => `/api/backups/${name}`;

function Downloads({ copies }: { copies: Backup[] }) {
  const [newest] = copies;
  return (
    <>
      <a href={addressOf(newest)} download className={`${buttonClass("secondary")} self-start`}>
        Download the last backup ({formatBytes(newest.size)})
      </a>
      {copies.length > 1 && (
        <details>
          <summary className="link w-fit cursor-pointer pointer-coarse:py-2.5">All {countOf(copies.length, "backup")}</summary>
          <ul className="mt-3 flex flex-col border-t border-joint">
            {copies.map((copy) => (
              <li key={copy.name} className="flex flex-wrap items-center justify-between gap-x-6 border-b border-joint py-2">
                <span>
                  <LocalTime iso={copy.time.toISOString()} exact />
                  {KINDS[copy.kind] && <span className="text-muted">, {KINDS[copy.kind]}</span>}
                </span>
                <a href={addressOf(copy)} download className="link pointer-coarse:py-2.5">
                  Download ({formatBytes(copy.size)})
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="field__note">
        A backup also holds the e-mail addresses and the scrambled passwords of all accounts, so keep it where nobody else gets to it. Only owners and developers can download one.
      </p>
    </>
  );
}

/** Whether the copies are still being made, which nobody would notice otherwise until one is needed. */
export function Backups({ backups, canDownload }: { backups: BackupState; canDownload: boolean }) {
  const { copies, state } = backups;
  const newest = copies.at(0);
  return (
    <AdminSection title="Backups" text="Once a day the server copies all texts, settings and accounts. The files of uploaded pictures and resource packs are not part of a backup.">
      <div className="flex max-w-xl flex-col gap-4">
        {state === "overdue" && (
          <Notice tone="danger">
            <p>
              <strong>The daily backup is not running.</strong> {backups.daily > 0 ? "The last daily one is more than two days old." : "There is no daily one yet."} Run <code className="whole font-mono">./setup.sh</code> on
              the server and choose “Update it to the latest version”. That repairs the backups as well.
            </p>
          </Notice>
        )}
        {newest && (
          <div>
            <p className="text-lg">
              Last backup: <strong><LocalTime iso={newest.time.toISOString()} exact /></strong>
            </p>
            <p className="text-muted">Kept at the moment: {countsOf(backups)}.</p>
          </div>
        )}
        {canDownload && newest && <Downloads copies={copies} />}
        {state === "starting" && <p>The {newest ? "next" : "first"} backup is made shortly after the site starts.</p>}
        <p className="field__note">
          To go back to a backup, run <code className="whole font-mono">./setup.sh</code> on the server and choose “Go back to a backup”.{canDownload && " One that you downloaded has to be in the folder data/backups there first, under the name it came with."}
        </p>
      </div>
    </AdminSection>
  );
}
