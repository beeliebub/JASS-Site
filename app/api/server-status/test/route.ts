import { apiSuccess, internalError, rateLimited, unauthorized } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth-guard";
import { configuredServer, pingServer } from "@/lib/mc-status";
import { checkIpRateLimit } from "@/lib/rate-limit";
import { readBody } from "@/lib/request-body";
import { getClientIp } from "@/lib/request-ip";
import { serverTargetSchema } from "@/lib/validation/server-status";

/** Lets an admin try out an address before it goes on a page. */
export async function POST(req: Request) {
  if (!(await requireAdmin())) return unauthorized();
  if (!checkIpRateLimit(`server-status-test:${getClientIp(req)}`)) return rateLimited();

  const body = await readBody(req, serverTargetSchema);
  if (body instanceof Response) return body;

  try {
    // Only the owner of the machine decides about addresses inside its own
    // network, by naming one in the environment. For anyone else this would
    // be a way to look around in there.
    const own = configuredServer();
    const isOwn = own?.host === body.host && own.port === body.port;
    const { status, failure } = await pingServer(body, { publicOnly: !isOwn });
    return apiSuccess({ status, classification: failure?.reason ?? status.state, error: failure?.message ?? null });
  } catch (error) {
    return internalError(error, "testing a server's address");
  }
}
