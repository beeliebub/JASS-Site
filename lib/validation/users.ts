import { z } from "zod";
import { PASSWORD_LENGTH } from "@/lib/passwords";
import { ROLES } from "@/lib/roles";

const roleSchema = z.enum(ROLES);

const newPasswordSchema = z.string().min(PASSWORD_LENGTH.min).max(PASSWORD_LENGTH.max);

export const userCreateSchema = z.object({
  email: z.string().email().max(200),
  password: newPasswordSchema,
  name: z.string().min(1).max(200).optional(),
  role: roleSchema,
});

export const userUpdateSchema = z.object({
  email: z.string().email().max(200).optional(),
  password: newPasswordSchema.optional(),
  /** Required to change the e-mail address or password of one's own account. */
  currentPassword: z.string().max(200).optional(),
  name: z.string().min(1).max(200).nullable().optional(),
  role: roleSchema.optional(),
});

/** Changing one's own password. Whoever only found an open browser doesn't know the current one. */
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: newPasswordSchema,
});
