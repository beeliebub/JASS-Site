import Link from "next/link";
import { Fragment } from "react";
import { DeleteButton } from "@/components/admin/list-controls";
import { describePicture, type ManagedPicture } from "@/components/admin/pictures/managed-picture";
import { useLocalDay } from "@/components/ui/local-time";
import { Picture } from "@/components/ui/picture";
import { formatBytes } from "@/lib/format";

/** One uploaded picture: small, with what is known about it and every place that shows it. */
export function PictureCard({ picture, deleteId, locked, onDelete }: { picture: ManagedPicture; deleteId: string; locked: boolean; onDelete: () => void }) {
  const { url, kind, size, uploadedAt, places, missing } = picture;
  const day = useLocalDay()(uploadedAt);
  const name = describePicture(picture, day);

  return (
    <li className="flex min-w-0 flex-col gap-3">
      {missing ? (
        <p className="flex aspect-4/3 items-center justify-center border-2 border-danger bg-surface p-3 text-center font-semibold text-danger">File missing</p>
      ) : (
        <a href={url} target="_blank" className="block aspect-4/3 overflow-hidden border border-border-strong bg-surface hover:border-foreground">
          <Picture src={url} alt={`${name}, open in full size`} width={480} height={360} sizes="(width < 40rem) 45vw, 18rem" className="size-full object-contain" />
        </a>
      )}

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 text-sm wrap-anywhere">
          <p className="font-semibold">
            {kind}, {formatBytes(size)}
          </p>
          <p className="text-muted">{day}</p>
          {places.length === 0 ? (
            <p className="text-muted">Not used</p>
          ) : (
            <p>
              Used by{" "}
              {places.map(({ label, href }, index) => (
                <Fragment key={href + label}>
                  {index > 0 && ", "}
                  <Link href={href} className="link">
                    {label}
                  </Link>
                </Fragment>
              ))}
            </p>
          )}
        </div>
        {places.length === 0 && <DeleteButton id={deleteId} label={`Delete the ${name}`} disabled={locked} onClick={onDelete} />}
      </div>

      {missing && places.length > 0 && (
        <p className="text-sm">The file is no longer on the server, so visitors don’t see it. Upload the same picture again, and it is back everywhere, or choose another one where it is used.</p>
      )}
    </li>
  );
}
