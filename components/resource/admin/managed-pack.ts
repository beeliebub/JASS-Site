/** A resource pack as admins get it. Players only ever learn what components/resource/pack-download.tsx shows. */
export type ManagedPack = {
  id: string;
  filename: string;
  size: number;
  /** A moment in ISO format. */
  uploadedAt: string;
  sha1: string;
  /** By this, Minecraft recognizes a pack. A new version keeps it. */
  uuid: string;
  /** Off for old versions. A mark for staff; it changes nothing. */
  active: boolean;
  /** The full address, for the Minecraft server. */
  downloadUrl: string;
  /** Its file is no longer on the server. */
  missing: boolean;
};
