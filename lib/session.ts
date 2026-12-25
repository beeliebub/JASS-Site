import { cache } from "react";
import { auth } from "@/auth";
import { isAdminRole } from "@/lib/roles";

/** The signed-in account, looked up once per page view no matter how many parts of the page ask for it. */
export const getSession = cache(async () => auth());

/** For what a page shows. Routes that change something use lib/auth-guard.ts. */
export async function viewerIsAdmin(): Promise<boolean> {
  return isAdminRole((await getSession())?.user?.role);
}
