import { BISU_STUDENT_EMAIL_DOMAIN } from "@/lib/constants";

export function normalizeBisuStudentEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isBisuStudentEmail(email: string): boolean {
  const normalized = normalizeBisuStudentEmail(email);
  
  // Must end with @bisu.edu.ph
  if (!normalized.endsWith(BISU_STUDENT_EMAIL_DOMAIN)) {
    return false;
  }

  // Extract username part (before @)
  const atIndex = normalized.lastIndexOf("@");
  const username = normalized.substring(0, atIndex);

  // Username must contain exactly one dot (firstname.lastname only, no middle names)
  const dotCount = (username.match(/\./g) || []).length;
  if (dotCount !== 1) {
    return false;
  }

  // Username must not start or end with a dot
  if (username.startsWith(".") || username.endsWith(".")) {
    return false;
  }

  // Username must have at least 3 characters (e.g., a.b minimum)
  if (username.length < 3) {
    return false;
  }

  // Valid characters: alphanumeric, dots, hyphens
  if (!/^[a-z0-9.-]+$/.test(username)) {
    return false;
  }

  return true;
}
