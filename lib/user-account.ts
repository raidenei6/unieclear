import { ROLES, type Role } from "@/lib/constants";
import type { AdminUser } from "@/types/eclearance";

export function getAccountLoginId(user: Pick<AdminUser, "studentId" | "ismisId" | "email">): string {
  return user.studentId ?? user.ismisId ?? user.email ?? "";
}

export function getAccountIdLabel(role: string): string {
  if (role === "student") return "School ID";
  if (role === "office" || role === "registrar") return "ISMIS ID";
  if (role === "admin" || role === "super_admin") return "Admin ID";
  return "ID";
}

export function resolveCreateUserLoginId(
  role: string,
  studentId?: string,
  ismisId?: string,
  cAdminId?: string
): string {
  if (role === ROLES.STUDENT) return studentId?.trim() ?? "";
  if (role === ROLES.OFFICE || role === ROLES.REGISTRAR) return ismisId?.trim() ?? "";
  if (role === ROLES.ADMIN || role === ROLES.SUPER_ADMIN) return cAdminId?.trim() ?? "";
  return "";
}
