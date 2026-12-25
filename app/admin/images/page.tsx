import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PicturesAdmin } from "@/components/admin/pictures/pictures-admin";
import { getSession } from "@/lib/session";
import { getPictures } from "@/lib/uploads";

export const metadata: Metadata = { title: "Pictures — Admin" };

export default async function AdminPicturesPage() {
  const session = await getSession();
  if (!session?.user) redirect("/login");

  const pictures = await getPictures();
  return (
    <PicturesAdmin
      pictures={pictures.map(({ id, url, ext, size, uploadedAt, places, missing }) => ({
        id,
        url,
        kind: ext === "jpg" ? "JPEG" : ext === "webp" ? "WebP" : ext.toUpperCase(),
        size,
        uploadedAt: uploadedAt.toISOString(),
        places,
        missing,
      }))}
    />
  );
}
