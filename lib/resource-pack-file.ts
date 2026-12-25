/**
 * Whether a file is a resource pack, told from the list of contents at the end
 * of the zip archive. The browser asks before it sends anything, the server
 * once it has the file.
 */

export const MAX_PACK_BYTES = 256 * 1024 * 1024;

/** Gives the bytes from `start` up to but not including `end`. */
type ReadBytes = (start: number, end: number) => Promise<Uint8Array>;

/** An archive begins with this, as every file in it does. */
const START_OF_ZIP = 0x04034b50;
const END_OF_ZIP = 0x06054b50;
const LARGE_FORMAT = 0x07064b50;
const ZIP_ENTRY = 0x02014b50;
const END_BYTES = 22;
/** Two more records in front of the end record, in the format that has room for larger numbers. */
const LARGE_FORMAT_BYTES = 76;
const ENTRY_BYTES = 46;
/** Ten times what a pack with tens of thousands of files needs. The size stands in the file, so it can say anything. */
const MAX_LIST_BYTES = 64 * 1024 * 1024;

const viewOf = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

/** The names of all files in a zip archive, or null if there is no list that could be read. */
async function namesInZip(size: number, read: ReadBytes): Promise<string[] | null> {
  if (size < END_BYTES || viewOf(await read(0, 4)).getUint32(0, true) !== START_OF_ZIP) return null;

  // The end record stands last, but a comment of up to 64 KiB may follow it.
  const tailStart = Math.max(0, size - END_BYTES - 0xffff);
  const tail = viewOf(await read(tailStart, size));
  let end = tail.byteLength - END_BYTES;
  while (end >= 0 && tail.getUint32(end, true) !== END_OF_ZIP) end -= 1;
  if (end < 0) return null;

  // Like Java, this looks for the list right in front of these records instead of where they say it is.
  const isLarge = end >= LARGE_FORMAT_BYTES && tail.getUint32(end - 20, true) === LARGE_FORMAT;
  const listBytes = isLarge ? Number(tail.getBigUint64(end - LARGE_FORMAT_BYTES + 40, true)) : tail.getUint32(end + 12, true);
  const listStart = tailStart + end - (isLarge ? LARGE_FORMAT_BYTES : 0) - listBytes;
  if (listStart < 0 || listBytes > MAX_LIST_BYTES) return null;

  const bytes = await read(listStart, listStart + listBytes);
  const list = viewOf(bytes);
  const text = new TextDecoder();
  const names: string[] = [];
  for (let at = 0; at + ENTRY_BYTES <= list.byteLength && list.getUint32(at, true) === ZIP_ENTRY; ) {
    const nameEnd = at + ENTRY_BYTES + list.getUint16(at + 28, true);
    names.push(text.decode(bytes.subarray(at + ENTRY_BYTES, nameEnd)));
    at = nameEnd + list.getUint16(at + 30, true) + list.getUint16(at + 32, true);
  }
  return names.length > 0 ? names : null;
}

/** What keeps Minecraft from using this file as a resource pack, or null if nothing does. */
export async function findPackProblem(size: number, read: ReadBytes): Promise<string | null> {
  const names = await namesInZip(size, read);
  if (!names) return "This isn’t a zip file, or it is damaged. Make the zip again and check that it opens on your computer.";

  if (!names.includes("pack.mcmeta")) {
    const inFolder = names.find((name) => name.endsWith("/pack.mcmeta"));
    return inFolder
      ? `Minecraft can’t read this zip, because the pack is in a folder inside it. Open the folder “${inFolder.slice(0, -"/pack.mcmeta".length)}”, select everything in it, and make a zip of that.`
      : "This zip isn’t a resource pack: the file “pack.mcmeta” is missing.";
  }
  if (!names.some((name) => /(^|\/)assets\//.test(name))) {
    return "There are no pictures or sounds in this pack: the folder “assets” is missing. A data pack doesn’t belong here, but in the world’s folder on the Minecraft server.";
  }
  return null;
}
