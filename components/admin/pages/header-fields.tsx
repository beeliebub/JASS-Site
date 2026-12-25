import { useState } from "react";
import { FieldsWhen } from "@/components/admin/fields-when";
import { ServerStatusTest } from "@/components/status/server-status-test";
import { CheckField, SelectField, TextField } from "@/components/ui/field";
import { siteConfig } from "@/lib/site-config";
import type { HeaderContent } from "@/lib/validation/pages";

type Status = Extract<HeaderContent, { kind: "status" }>;

/** Whose state it shows. An entry without an address means this site's own server. */
function serverOf({ protocol, host, port, useGlobalStatus }: Status) {
  if (protocol === "manual") return "manual";
  return host && port && !useGlobalStatus ? "other" : "own";
}

/** What stands beside the site's name on one page. Read back with `headerContentFrom`. */
export function HeaderFields({ content }: { content: HeaderContent | null }) {
  const status = content?.kind === "status" ? content : null;
  const [kind, setKind] = useState<string>(content?.kind ?? "none");
  const [server, setServer] = useState<string>(status ? serverOf(status) : "own");
  const [host, setHost] = useState(status?.host ?? "");
  const [port, setPort] = useState(String(status?.port ?? 25565));

  return (
    <>
      <SelectField label="Shown in the header" name="header" value={kind} onChange={(event) => setKind(event.target.value)} hint="Beside the name of the site, on this page only.">
        <option value="none">Nothing</option>
        <option value="text">A short text</option>
        <option value="status">The state of a server</option>
      </SelectField>
      <FieldsWhen when={kind === "text"} label="Text in the header">
        <TextField label="Text" name="headerText" required maxLength={200} defaultValue={content?.kind === "text" ? content.text : ""} hint="There is room for two short lines." />
      </FieldsWhen>
      <FieldsWhen when={kind === "status"} label="Server in the header">
        <SelectField label="Which server" name="server" value={server} onChange={(event) => setServer(event.target.value)}>
          <option value="own">The {siteConfig.name} server</option>
          <option value="other">Another Minecraft server</option>
          <option value="manual">Any server, with a state set by hand</option>
        </SelectField>
        <FieldsWhen when={server === "other"} label="Address of the server">
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem]">
            <TextField label="Server address" name="host" required maxLength={300} pattern="\s*\S+\s*" placeholder="mc.example.net" autoCapitalize="none" spellCheck={false} value={host} onChange={(event) => setHost(event.target.value)} />
            <TextField label="Port" name="port" type="number" required min={1} max={65535} value={port} onChange={(event) => setPort(event.target.value)} />
          </div>
          <ServerStatusTest host={host} port={Number(port)} />
        </FieldsWhen>
        <FieldsWhen when={server === "manual"} label="State of the server">
          <CheckField label="It is online" name="online" defaultChecked={status?.manualOnline ?? true} />
          <div className="grid grid-cols-2 gap-4">
            <TextField label="Players" name="players" type="number" required min={0} max={100_000} defaultValue={status?.manualPlayers ?? 0} />
            <TextField label="Places" name="places" type="number" required min={0} max={100_000} defaultValue={status?.manualMaxPlayers ?? 0} />
          </div>
        </FieldsWhen>
        <TextField label="Name of the server" name="serverName" maxLength={80} defaultValue={status?.label ?? ""} hint="Optional. It stands in front of the state." />
      </FieldsWhen>
    </>
  );
}

export function headerContentFrom(fields: FormData): HeaderContent | null {
  const text = (name: string) => String(fields.get(name) ?? "").trim();
  const kind = text("header");
  if (kind === "text") return text("headerText") ? { kind, text: text("headerText") } : null;
  if (kind !== "status") return null;

  const named = { kind, label: text("serverName") || undefined } as const;
  switch (text("server")) {
    case "other":
      return { ...named, host: text("host"), port: Number(text("port")), useGlobalStatus: false, protocol: "minecraft-java" };
    case "manual":
      return { ...named, protocol: "manual", manualOnline: fields.has("online"), manualPlayers: Number(text("players")), manualMaxPlayers: Number(text("places")) };
    default:
      return { ...named, useGlobalStatus: true, protocol: "minecraft-java" };
  }
}
