import { ApiError } from "@/lib/api-client";

type Answer = { data?: unknown; error?: { code?: string; message?: string } } | null;

/**
 * Uploads a pack. A pack can take minutes, and `fetch` can't say how much of it
 * has been sent, so this is the older request that can. `signal` cancels it.
 */
export function sendPack(file: File, { keepIdOf, onSent, signal }: { keepIdOf: string | null; onSent: (bytes: number) => void; signal: AbortSignal }): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", "/api/resource-pack");
    request.responseType = "json";
    request.setRequestHeader("Content-Type", "application/zip");
    // A header can only hold plain letters.
    request.setRequestHeader("X-Filename", encodeURIComponent(file.name));
    if (keepIdOf) request.setRequestHeader("X-Share-Uuid-From", keepIdOf);
    request.upload.onprogress = ({ loaded }) => onSent(loaded);
    request.onload = () => {
      if (request.status === 201) return resolve();
      const answer = request.response as Answer;
      reject(new ApiError(answer?.error?.message ?? "The pack could not be stored. Try again in a moment.", answer?.error?.code));
    };
    request.onerror = () => reject(new ApiError("The upload was cut off. Check your connection and try again."));
    request.onabort = () => reject(signal.reason);
    signal.addEventListener("abort", () => request.abort(), { once: true });
    request.send(file);
  });
}
