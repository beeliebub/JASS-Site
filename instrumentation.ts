/** Next.js calls this once when the server starts. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { drawAllPlates } = await import("@/lib/plates/draw-all");
  // Not awaited: the site answers at once, and the drawings are ready a second later.
  void drawAllPlates();
}
