import { noSuchAddress } from "@/lib/wiki-entrance/request";

/** Every address of the entrance that no other route answers, for example a page asked for by its address instead of its id. */
export const dynamic = "force-dynamic";
export { noSuchAddress as DELETE, noSuchAddress as GET, noSuchAddress as PATCH, noSuchAddress as POST, noSuchAddress as PUT };
