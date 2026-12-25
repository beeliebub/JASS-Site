import { z } from "zod";

/**
 * The addresses that may stand in a link or a picture. Everything else is
 * refused before it is stored, `javascript:`, `data:` and `//host/…` among it.
 */

const SOMEWHERE = "https://this-site.invalid";

const isPathOnThisSite = (value: string) => {
  if (!/^\/(?!\/)\S*$/.test(value) || value.includes("\\")) return false;
  try {
    return new URL(value, SOMEWHERE).origin === SOMEWHERE;
  } catch {
    return false;
  }
};

const isHttpUrl = (value: string) => /^https?:\/\//.test(value) && z.string().url().safeParse(value).success;

export const LINK_HINT = "Use a path on this site that starts with /, or a full address that starts with https://.";

/** A page, on this site or another. */
export const linkUrlSchema = z.string().trim().max(2000).refine((value) => isHttpUrl(value) || isPathOnThisSite(value), LINK_HINT);

/** The same for links an admin writes, which may also lead to a place on the page or to an e-mail address. */
export const hrefSchema = z
  .string()
  .trim()
  .max(2000)
  .refine((value) => /^#[^\s]+$/.test(value) || /^mailto:[^\s@]+@[^\s@]+$/i.test(value) || linkUrlSchema.safeParse(value).success, LINK_HINT);

export const PICTURE_HINT = "The address of a picture starts with https://, or with / if the picture is on this site.";

export const isPictureUrl = (value: string) => isHttpUrl(value) || isPathOnThisSite(value);
