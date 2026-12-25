import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { siteConfig } from "@/lib/site-config";
import { getSharePictureFile } from "@/lib/site-settings";

// Which picture it is can change at any time, so Next.js must not settle the answer while it builds the site.
export const dynamic = "force-dynamic";

export const alt = `${siteConfig.name}, a Minecraft server`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/jpeg";

const answer = (picture: Buffer, type: string) => new Response(new Uint8Array(picture), { headers: { "Content-Type": type, "Cache-Control": "public, max-age=3600" } });

/** Drawing is work, and anybody can ask for this address, so the last picture is kept. */
let drawn: { file: string; picture: Promise<Buffer> } | null = null;

/** In the one shape that every app shows whole. As a JPEG, because some apps leave out a preview picture that is too large. */
function draw(file: string): Promise<Buffer> {
  if (drawn?.file !== file) drawn = { file, picture: sharp(file).autoOrient().resize(size).flatten({ background: "white" }).jpeg({ quality: 85 }).toBuffer() };
  return drawn.picture;
}

/** The owner's picture for shared links. Without one, or if its file is lost, it is the standard one. */
export default async function SharePicture() {
  const file = await getSharePictureFile();
  if (file) {
    try {
      return answer(await draw(file), contentType);
    } catch (error) {
      drawn = null;
      console.error("The picture for shared links could not be read, so the standard one is sent:", error);
    }
  }
  return answer(await fs.readFile(path.join(process.cwd(), "public", "share-picture.png")), "image/png");
}
