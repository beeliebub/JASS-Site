"use client";

import { startTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/admin/toast";
import type { ManagedPicture } from "@/components/admin/pictures/managed-picture";
import { ApiError, messageOf } from "@/lib/api-client";
import { countOf } from "@/lib/format";
import { checkPicture, storePicture } from "@/lib/upload-image";

/** Uploads several pictures, one after another, and says which ones could not be stored and why. */
export function usePictureUploads(pictures: ManagedPicture[]) {
  const router = useRouter();
  const { showSuccess } = useToast();
  const [progress, setProgress] = useState<string | null>(null);
  const [refused, setRefused] = useState<string[]>([]);

  async function upload(files: File[]) {
    const problems: string[] = [];
    // What can't work is said before anything is sent.
    const sendable = files.filter((file) => {
      try {
        checkPicture(file);
        return true;
      } catch (error) {
        problems.push(messageOf(error));
        return false;
      }
    });
    setRefused([...problems]);

    const present = new Set(pictures.filter(({ missing }) => !missing).map(({ id }) => id));
    let added = 0;
    let known = 0;
    for (const [index, file] of sendable.entries()) {
      setProgress(sendable.length > 1 ? `Uploading ${index + 1} of ${sendable.length}…` : "Uploading…");
      try {
        const { id } = await storePicture(file);
        if (present.has(id)) known += 1;
        else added += 1;
        present.add(id);
      } catch (error) {
        problems.push(`“${file.name}”: ${messageOf(error)}`);
        const left = sendable.length - index - 1;
        // Without a connection, or without space on the server, the others would only fail one by one.
        if (error instanceof ApiError && (error.code === null || error.code === "no_space")) {
          if (left > 0) problems.push(`${countOf(left, "picture")} after it ${left === 1 ? "was" : "were"} not sent.`);
          break;
        }
      }
    }

    setProgress(null);
    setRefused(problems);
    if (added > 0) startTransition(() => router.refresh());
    const news = [added > 0 && `${countOf(added, "picture")} uploaded.`, known > 0 && `${countOf(known, "picture")} ${known === 1 ? "was" : "were"} here already.`].filter(Boolean);
    if (news.length > 0) showSuccess(news.join(" "));
  }

  return { progress, refused, clearRefused: () => setRefused([]), upload };
}
