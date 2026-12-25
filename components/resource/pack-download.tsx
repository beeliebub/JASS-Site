import { Section } from "@/components/blocks/section";
import { LocalTime } from "@/components/ui/local-time";
import { formatBytes } from "@/lib/format";

/** All a player needs: the file, and where it goes. */
export function PackDownload({ pack }: { pack: { id: string; size: number; uploadedAt: Date } | undefined }) {
  if (!pack) {
    return (
      <Section plain>
        <p className="text">There is no resource pack at the moment. You can join and play without one.</p>
      </Section>
    );
  }

  return (
    <Section
      plain
      margin={
        <>
          <a href={`/api/resource-pack/${pack.id}`} download className="btn min-h-16 w-full px-10 text-xl sm:w-auto">
            Download
          </a>
          <p>
            {formatBytes(pack.size)},{" "}
            <span className="whitespace-nowrap">
              from <LocalTime iso={pack.uploadedAt.toISOString()} />
            </span>
          </p>
        </>
      }
    >
      <div className="text flex flex-col gap-4">
        <p>If Minecraft offers you a resource pack when you join the server, just accept it. Then you don’t need this download.</p>
        <p>
          To add it yourself, open <strong>Options</strong>, <strong>Resource Packs</strong> and then <strong>Open Pack Folder</strong> in Minecraft. Put the file in there without unzipping it, and choose the pack in the list.
        </p>
      </div>
    </Section>
  );
}
