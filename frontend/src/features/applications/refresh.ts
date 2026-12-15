import "server-only";

import { revalidatePath } from "next/cache";

/**
 * After a write to a Job Application or anything in it. The browser keeps pages it already
 * visited; "layout" covers everything under /applications: the list and the detail would
 * otherwise show the old data.
 */
export function refreshApplications(): void {
  revalidatePath("/applications", "layout");
}
