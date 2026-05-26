import { ROLES, type Role } from "@/lib/constants";
import type { AdminUser } from "@/types/eclearance";

export function getAccountLoginId(user: Pick<AdminUser, "studentId" | "ismisId" | "email">): string {
  return user.studentId ?? user.ismisId ?? user.email ?? "";
}

export function getAccountIdLabel(role: string): string {
  if (role === "student") return "School ID";
  if (role === "office" || role === "registrar") return "ISMIS ID";
  return "ID";
}

export function resolveCreateUserLoginId(
  role: string,
  studentId?: string,
  ismisId?: string
): string {
  if (role === ROLES.STUDENT) return studentId?.trim() ?? "";
  if (role === ROLES.OFFICE || role === ROLES.REGISTRAR) return ismisId?.trim() ?? "";
  return "";
}
