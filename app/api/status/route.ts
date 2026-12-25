import { apiSuccess } from "@/lib/api-response";
import { getOwnServerStatus } from "@/lib/mc-status";

export const dynamic = "force-dynamic";

/** Public: whether this site's own Minecraft server is up. */
export async function GET() {
  return apiSuccess(await getOwnServerStatus());
}
