import "server-only";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { pagePath } from "@/lib/routes";

const SHA1_RE = /^[a-f0-9]{40}$/;

// Each name stands in its own path.join: from there the build can tell which folder is meant, and
// doesn't take the whole project for one that the server reads from.
const uploadsDir = () => process.env.UPLOADS_DIR ?? path.join(process.cwd(), "uploads");
const imagesDir = () => path.join(uploadsDir(), "images");
const packsDir = () => path.join(uploadsDir(), "resource-packs");

/** The files in one of these folders. Pages have to work without it too: the first upload makes it, and a disk can be missing. */
async function filesIn(dir: string): Promise<Set<string>> {
  try {
    return new Set(await fs.promises.readdir(dir));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") console.error(`The uploads in ${dir} can't be read, so they count as missing:`, error);
    return new Set();
  }
}

/**
 * A file is stored under the SHA-1 of its content. That always comes from the
 * site's own hasher or database; checking it here again means that no future
 * caller can turn text from somewhere else into a path.
 */
function checked(sha1: string): string {
  if (!SHA1_RE.test(sha1)) throw new Error(`Refusing to build a path from invalid sha1: "${sha1}"`);
  return sha1;
}

export const imagePath = (sha1: string, ext: string) => path.join(imagesDir(), `${checked(sha1)}.${ext}`);
export const packPath = (sha1: string) => path.join(packsDir(), `${checked(sha1)}.zip`);

export const tempImagePath = () => path.join(imagesDir(), `${crypto.randomUUID()}.tmp`);
export const tempPackPath = () => path.join(packsDir(), `${crypto.randomUUID()}.tmp`);

export const imageUrl = ({ sha1, ext }: { sha1: string; ext: string }) => `/api/uploads/images/${sha1}.${ext}`;

/** Somewhere a picture is shown, and where to go to change that. */
export type PicturePlace = { label: string; href: string };

type ReadClient = Pick<Prisma.TransactionClient, "block" | "post" | "page" | "blockDefinition" | "siteSettings">;

/**
 * Says for any image where the site shows it. There is no table that links
 * images to where they are used: most of them stand as an address inside a
 * longer text. So every stored text that can hold one is searched for the
 * image's fingerprint, which works for whatever field an address was put in.
 */
async function loadImageUsage(client: ReadClient): Promise<(image: { id: string; sha1: string }) => PicturePlace[]> {
  const [blocks, posts, pages, blockTypes, settings] = await Promise.all([
    client.block.findMany({ select: { data: true, page: { select: { title: true, slug: true } } } }),
    client.post.findMany({ select: { body: true, title: true, slug: true } }),
    client.page.findMany({ select: { headerContent: true, title: true, slug: true } }),
    client.blockDefinition.findMany({ select: { htmlTemplate: true, name: true } }),
    client.siteSettings.findMany({ select: { faviconImageId: true, embedImageId: true } }),
  ]);
  const pagePlace = ({ title, slug }: { title: string; slug: string }): PicturePlace => ({ label: title, href: pagePath(slug) });
  const texts: { text: string | null; place: PicturePlace }[] = [
    ...blocks.map(({ data, page }) => ({ text: data, place: pagePlace(page) })),
    ...pages.map((page) => ({ text: page.headerContent, place: pagePlace(page) })),
    ...posts.map(({ body, title, slug }) => ({ text: body, place: { label: title, href: `/news/${slug}` } })),
    ...blockTypes.map(({ htmlTemplate, name }) => ({ text: htmlTemplate, place: { label: `Own block “${name}”`, href: "/admin/block-types" } })),
  ];

  return ({ id, sha1 }) => {
    const places = texts.filter(({ text }) => text?.includes(sha1)).map(({ place }) => place);
    if (settings.some(({ faviconImageId }) => faviconImageId === id)) places.push({ label: "Tab icon", href: "/admin/settings" });
    if (settings.some(({ embedImageId }) => embedImageId === id)) places.push({ label: "Link preview", href: "/admin/settings" });
    // A page that shows a picture twice is still one place.
    return [...new Map(places.map((place) => [`${place.href} ${place.label}`, place])).values()];
  };
}

export async function isUploadedImageInUse(client: ReadClient, image: { id: string; sha1: string }): Promise<boolean> {
  return (await loadImageUsage(client))(image).length > 0;
}

/**
 * Every uploaded picture, newest first. A backup holds the list of pictures
 * but not their files, so after going back to one the file of a picture that
 * was deleted since is `missing`.
 */
export async function getPictures() {
  const [images, placesOf, present] = await Promise.all([
    prisma.uploadedImage.findMany({ orderBy: { uploadedAt: "desc" } }),
    loadImageUsage(prisma),
    filesIn(imagesDir()),
  ]);
  return images.map((image) => ({ ...image, url: imageUrl(image), places: placesOf(image), missing: !present.has(`${image.sha1}.${image.ext}`) }));
}

/** How many of the pictures a stored state refers to have been deleted. */
export async function countMissingImages(client: Pick<Prisma.TransactionClient, "uploadedImage">, state: unknown): Promise<number> {
  const used = new Set(Array.from(JSON.stringify(state).matchAll(/\/api\/uploads\/images\/([a-f0-9]{40})\./g), ([, sha1]) => sha1));
  if (used.size === 0) return 0;
  const existing = await client.uploadedImage.findMany({ where: { sha1: { in: [...used] } }, select: { sha1: true } });
  return used.size - new Set(existing.map(({ sha1 }) => sha1)).size;
}

/** Every resource pack, newest first. As with pictures, the file of one can be missing. */
export async function getPacks() {
  const [packs, present] = await Promise.all([prisma.resourcePack.findMany({ orderBy: { uploadedAt: "desc" } }), filesIn(packsDir())]);
  return packs.map((pack) => ({ ...pack, missing: !present.has(`${pack.sha1}.zip`) }));
}
