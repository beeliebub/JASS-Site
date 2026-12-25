import { formatBytes } from "@/lib/format";
import type { PicturePlace } from "@/lib/uploads";

/** An uploaded picture as the page under /admin/images gets it from the server. */
export type ManagedPicture = {
  id: string;
  url: string;
  /** "PNG" */
  kind: string;
  size: number;
  /** A moment in ISO format. */
  uploadedAt: string;
  places: PicturePlace[];
  missing: boolean;
};

/** For questions and screen readers. The site keeps no file names of pictures, so this is what tells them apart. */
export const describePicture = ({ kind, size }: ManagedPicture, day: string) => `${kind} picture from ${day}, ${formatBytes(size)}`;
