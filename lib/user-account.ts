import { ROLES, type Role } from "@/lib/constants";
import type { AdminUser } from "@/types/eclearance";

export function getAccountLoginId(user: Pick<AdminUser, "studentId" | "ismisId" | "email">): string {
  return user.studentId ?? user.ismisId ?? user.email ?? "";
}

export function getAccountIdLabel(role: string): string {
  if (role === "student") return "School ID";
  if (role === "office" || role === "registrar" ||
      role === "sds_admin" || role === "sao_admin" ||
      role === "guard" || role === "accreditation_admin" ||
      role === "mis_director" || role === "alumni_director" ||
      role === "pio" || role === "paragon" ||
      role === "research_director" || role === "extension" ||
      role === "innovation") return "ISMIS ID";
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
  if (role === ROLES.OFFICE || role === ROLES.REGISTRAR ||
      role === ROLES.SDS_ADMIN || role === ROLES.SAO_ADMIN ||
      role === ROLES.GUARD || role === ROLES.ACCREDITATION_ADMIN ||
      role === ROLES.MIS_DIRECTOR || role === ROLES.ALUMNI_DIRECTOR ||
      role === ROLES.PIO || role === ROLES.PARAGON ||
      role === ROLES.RESEARCH_DIRECTOR || role === ROLES.EXTENSION ||
      role === ROLES.INNOVATION) return ismisId?.trim() ?? "";
  if (role === ROLES.ADMIN || role === ROLES.SUPER_ADMIN) return cAdminId?.trim() ?? "";
  return "";
}
