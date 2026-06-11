"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { requireAdmin } from "@/lib/middleware/auth";
import { logServerError } from "@/lib/logging";
import { deleteMagicLink, clearMagicLinks } from "@/lib/magic-link";

async function requireAdminCampus(): Promise<string> {
  await requireAdmin();
  const session = await getSession();
  const campus = session?.campus;
  if (!campus) {
    throw new Error("Your account has no assigned campus.");
  }
  return campus;
}

export async function deleteMagicLinkAction(id: string): Promise<void> {
  const campus = await requireAdminCampus();
  try {
    await deleteMagicLink(id, campus);
    revalidatePath("/admin/magic-links");
  } catch (error) {
    logServerError("admin.magicLinks.delete", error);
    throw error;
  }
}

export async function clearMagicLinksAction(): Promise<{ removed: number }> {
  const campus = await requireAdminCampus();
  try {
    const removed = await clearMagicLinks(campus);
    revalidatePath("/admin/magic-links");
    return { removed };
  } catch (error) {
    logServerError("admin.magicLinks.clear", error);
    throw error;
  }
}
