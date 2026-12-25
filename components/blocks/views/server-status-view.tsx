import { Section } from "@/components/blocks/section";
import type { BlockViewProps } from "@/components/blocks/types";
import { ServerRows } from "@/components/status/server-status-list";

export function ServerStatusView({ data: { servers }, references: { ownServer, site } }: BlockViewProps<"serverStatus">) {
  if (servers.length === 0) return null;
  return (
    <Section flow>
      <ServerRows servers={servers} own={ownServer?.status ?? null} ownAddress={site?.serverIp} />
    </Section>
  );
}
