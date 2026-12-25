import { apiSuccess, internalError, rateLimited } from "@/lib/api-response";
import { getServerStatus, UNKNOWN_STATUS } from "@/lib/mc-status";
import { prisma } from "@/lib/prisma";
import { createRateLimiter } from "@/lib/rate-limit";
import { readBody } from "@/lib/request-body";
import { getClientIp } from "@/lib/request-ip";
import { builtInBlockData } from "@/lib/block-data";
import { parseHeaderContent } from "@/lib/validation/pages";
import { serverStatusRequestSchema, type ServerTarget } from "@/lib/validation/server-status";

export const dynamic = "force-dynamic";

// An open page asks every 45 seconds, and a whole household can share one
// address. What protects the servers is the cache in lib/mc-status.ts.
const requests = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 300 });

const nameOf = ({ host, port }: ServerTarget) => `${host.trim().toLowerCase()}:${port}`;

/** The servers that stand on a page of this site or in its header. Nobody can make it contact any other. */
async function listedServers(): Promise<Set<string>> {
  const [blocks, pages] = await Promise.all([
    prisma.block.findMany({ where: { type: "serverStatus" }, select: { data: true } }),
    prisma.page.findMany({ where: { headerContent: { not: null } }, select: { headerContent: true } }),
  ]);
  const inHeaders = pages.map(({ headerContent }) => parseHeaderContent(headerContent)).filter((content) => content?.kind === "status");
  const servers = [...blocks.flatMap(({ data }) => builtInBlockData("serverStatus", data).servers), ...inHeaders];
  return new Set(servers.flatMap(({ host, port }) => (host && port ? [nameOf({ host, port })] : [])));
}

/**
 * Public: the live status of the servers in a Server Status block, in the
 * sequence they were asked for. One that can't be checked is "unknown" and
 * doesn't keep the others from being answered.
 */
export async function POST(req: Request) {
  if (!requests.take(getClientIp(req)).allowed) return rateLimited();

  const body = await readBody(req, serverStatusRequestSchema);
  if (body instanceof Response) return body;

  try {
    const listed = await listedServers();
    return apiSuccess(
      await Promise.all(
        // In one spelling for everybody, or each spelling would be a ping of its own.
        body.servers.map((server) => (listed.has(nameOf(server)) ? getServerStatus({ ...server, host: server.host.toLowerCase() }, { publicOnly: true }) : UNKNOWN_STATUS)),
      ),
    );
  } catch (error) {
    return internalError(error, "asking a server for its status");
  }
}
