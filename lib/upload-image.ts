import { ApiError } from "@/lib/api-client";
import { formatBytes } from "@/lib/format";

export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];
/** The same limit as in the upload route, so that nobody waits for an upload that will be refused. */
const MAX_BYTES = 10 * 1024 * 1024;

export type ImageSize = { width: number; height: number };

/** How big a picture really is. Pages reserve its place with it. Undefined if the browser can't tell. */
export function imageSizeOf(src: string): Promise<ImageSize | undefined> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image.naturalWidth > 0 ? { width: image.naturalWidth, height: image.naturalHeight } : undefined);
    image.onerror = () => resolve(undefined);
    image.src = src;
  });
}

export type StoredPicture = { id: string; url: string; size: number };

/** Throws, before anything is sent, for what the server would refuse anyway. */
export function checkPicture(file: File) {
  if (!IMAGE_TYPES.includes(file.type)) throw new ApiError(`“${file.name}” can’t be used. Only PNG, JPEG, GIF and WebP pictures work.`);
  if (file.size > MAX_BYTES) throw new ApiError(`“${file.name}” is ${formatBytes(file.size)}. A picture can have up to 10 MB.`);
}

/** Stores a picture on the site. One that is there already is not stored twice. */
export async function storePicture(file: File): Promise<StoredPicture> {
  checkPicture(file);
  let response: Response;
  try {
    response = await fetch("/api/uploads/images", { method: "POST", body: file, headers: { "Content-Type": file.type } });
  } catch {
    throw new ApiError("The upload was cut off. Check your connection and try again.");
  }
  const answer = (await response.json().catch(() => null)) as { data?: StoredPicture; error?: { code?: string; message?: string } } | null;
  if (!response.ok || !answer?.data) throw new ApiError(answer?.error?.message ?? "The picture could not be stored. Try again in a moment.", answer?.error?.code);
  return answer.data;
}

/** The same, for whoever only needs the address of the picture. It ends with the real size (`#800x600`): in a text there is no other place for it, and without it a phone loads the original. */
export async function uploadImage(file: File): Promise<string> {
  const { url } = await storePicture(file);
  const size = await imageSizeOf(url);
  return size ? `${url}#${size.width}x${size.height}` : url;
}
