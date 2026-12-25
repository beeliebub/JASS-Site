"use client";

import { EditableText } from "@/components/admin/editable-text";
import { AddButton } from "@/components/admin/list-controls";
import { listChanges } from "@/components/admin/list-changes";
import { ChoiceSetting, NumberSetting, SwitchSetting } from "@/components/admin/settings";
import { useItemKeys } from "@/components/admin/use-item-keys";
import { ItemSettings } from "@/components/blocks/editors/item-settings";
import { Section } from "@/components/blocks/section";
import type { BlockData, BlockEditorProps } from "@/components/blocks/types";
import { ServerRows } from "@/components/status/server-status-list";
import { ServerStatusTest } from "@/components/status/server-status-test";

const MAX_SERVERS = 5;
const KINDS = { "minecraft-java": "Ask the server", manual: "Set by hand" };

export function ServerStatusEditor({ data: { servers }, references: { ownServer, site }, onSaveData }: BlockEditorProps<"serverStatus">) {
  const entries = listChanges<BlockData<"serverStatus">["servers"][number]>((edit, done) => onSaveData((current) => ({ ...current, servers: edit(current.servers) }), done));
  const keys = useItemKeys(servers);
  return (
    <Section flow>
      <ServerRows
        servers={servers}
        own={ownServer?.status ?? null}
        fields={(index) => {
          const server = servers[index];
          const byHand = server.protocol === "manual";
          return {
            key: keys[index],
            label: <EditableText wraps value={server.label} onSave={(label) => entries.edit(index, { label })} label={`name of server ${index + 1}`} />,
            address: (
              <EditableText
                wraps
                value={server.host ?? ""}
                onSave={(host) => entries.edit(index, { host: host || null })}
                label={`address of “${server.label}”`}
                allowEmpty
                placeholder={byHand ? "Address (optional)" : (site?.serverIp ?? "This site’s own server")}
              />
            ),
            controls: (
              <ItemSettings what="server" name={server.label} index={index} count={servers.length} onMove={(direction) => entries.move(index, direction)} onDelete={() => entries.remove(index)}>
                <ChoiceSetting label="State" value={server.protocol} choices={KINDS} onSave={(protocol) => entries.edit(index, { protocol })} />
                {byHand && (
                  <>
                    <SwitchSetting label="Online" value={server.manualOnline ?? false} onSave={(manualOnline) => entries.edit(index, { manualOnline })} />
                    <NumberSetting label="Players" value={server.manualPlayers ?? 0} min={0} max={100_000} onSave={(players) => entries.edit(index, { manualPlayers: players ?? 0 })} />
                    <NumberSetting label="Places" value={server.manualMaxPlayers ?? 0} min={0} max={100_000} onSave={(places) => entries.edit(index, { manualMaxPlayers: places ?? 0 })} />
                  </>
                )}
                {!byHand && server.host && (
                  <>
                    <NumberSetting label="Port" value={server.port ?? 25565} min={1} max={65535} onSave={(port) => entries.edit(index, { port: port ?? 25565 })} />
                    <ServerStatusTest host={server.host} port={server.port ?? 25565} />
                  </>
                )}
              </ItemSettings>
            ),
          };
        }}
      />
      <AddButton disabled={servers.length >= MAX_SERVERS} onClick={() => entries.add({ label: "New server", protocol: "minecraft-java", host: null, port: 25565 })} className="mt-5">
        Add server
      </AddButton>
    </Section>
  );
}
