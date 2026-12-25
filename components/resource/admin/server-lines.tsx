import type { ManagedPack } from "@/components/resource/admin/managed-pack";
import { CopyButton } from "@/components/ui/copy-button";
import { buildResourcePackSnippet } from "@/lib/format";

/** The exact lines with which a Minecraft server offers this pack. */
export function ServerLines({ pack, copyId }: { pack: ManagedPack; copyId?: string }) {
  const lines = buildResourcePackSnippet(pack);
  return (
    <div id={copyId} tabIndex={copyId ? -1 : undefined} className="flex flex-col items-start gap-3">
      <pre data-copied-text className="w-full border border-border-strong bg-surface p-3 font-mono text-sm whitespace-pre-wrap wrap-anywhere">
        {lines}
      </pre>
      <CopyButton text={lines} label="Copy the lines" of={`for “${pack.filename}”`} />
    </div>
  );
}
