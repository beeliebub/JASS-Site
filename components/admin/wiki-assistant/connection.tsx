import { buttonClass } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";

export const KEY_FILE = "jass-wiki-key.txt";

/** Everything an assistant has to be told once. The rest it reads from the guide the site itself serves. */
function connectionNote(siteName: string, entranceUrl: string): string {
  return `You can read and update the wiki of ${siteName}. Begin every session with this request and read the whole answer, down to its last line. It is the guide, and it explains everything else:

curl -sS -H "@KEY_FILE" ${entranceUrl}

KEY_FILE is the full path of the file ${KEY_FILE}, which holds your key. If you don't know where it is, ask me. Never show what is in it, and never copy it into another file, a message or a page.`;
}

export type Connection = { siteName: string; entranceUrl: string };

export function ConnectionNote({ siteName, entranceUrl }: Connection) {
  const note = connectionNote(siteName, entranceUrl);
  return (
    <div className="flex max-w-xl flex-col items-start gap-3">
      <pre data-copied-text className="w-full border border-border-strong bg-surface p-4 font-mono text-sm leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">
        {note}
      </pre>
      <CopyButton text={note} label="Copy note" className={buttonClass("primary")} />
    </div>
  );
}
