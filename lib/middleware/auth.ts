import { requireSession, ROLES } from "@/lib/auth";
import type { Role } from "@/lib/constants";

export async function requireAuth(): Promise<void> {
  await requireSession();
}

export async function requireRole(role: Role): Promise<void> {
  const session = await requireSession();
  if (session.role !== role) {
    throw new Error("Forbidden");
  }
}

export async function requireAdmin(): Promise<void> {
  await requireRole(ROLES.ADMIN);
}

export async function requireSuperAdmin(): Promise<void> {
  await requireRole(ROLES.SUPER_ADMIN);
}
