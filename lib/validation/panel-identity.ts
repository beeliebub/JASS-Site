import { z } from "zod";

/**
 * The ids are those of this site's accounts: the panel has them from
 * /api/panel/session and /api/panel/accounts. The pattern only has to keep
 * garbage out.
 */
export const panelIdentityRequestSchema = z
  .object({ userId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/) })
  .strict();
