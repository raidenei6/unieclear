import { requireSession, ROLES } from "@/lib/auth";
import { getOfficeSubUserSession } from "@/lib/actions/office-sub-user-auth";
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

export async function requireStudent(): Promise<void> {
  await requireRole(ROLES.STUDENT);
}

export async function requireOffice(): Promise<void> {
  const session = await requireSession();
  if (session.role !== ROLES.OFFICE && session.role !== ROLES.REGISTRAR) {
    throw new Error("Forbidden");
  }
}

export async function requireOfficeSubUser(): Promise<void> {
  const session = await getOfficeSubUserSession();
  if (!session) {
    throw new Error("Forbidden: Office sub-user session required");
  }
}
