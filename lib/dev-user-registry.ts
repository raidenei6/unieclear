import { ALL_CAMPUSES_LABEL, ROLES, type Role } from "@/lib/constants";

export type DevAccount = {
  loginId: string;
  /** Dev/local only; production students use self-registration. */
  password?: string;
  email?: string;
  role: Role;
  campus: string;
  name: string;
  office?: string;
};

const registry = new Map<string, DevAccount>();

const SEED: DevAccount[] = [
  {
    loginId: "SADMIN-00001",
    password: "password",
    role: ROLES.SUPER_ADMIN,
    campus: ALL_CAMPUSES_LABEL,
    name: "Super Admin",
  },
  {
    loginId: "CADMIN-10001",
    password: "password",
    role: ROLES.ADMIN,
    campus: "BISU Main",
    name: "Admin User",
  },
  {
    loginId: "179513",
    password: "password",
    role: ROLES.STUDENT,
    campus: "BISU Main",
    name: "Juan Dela Cruz",
  },
  {
    loginId: "123456",
    password: "password",
    role: ROLES.OFFICE,
    campus: "BISU Clarin",
    name: "Maria Santos",
    office: "library",
  },
  {
    loginId: "234567",
    password: "password",
    role: ROLES.REGISTRAR,
    campus: "BISU Main",
    name: "Pedro Garcia",
  },
];

for (const account of SEED) {
  registry.set(account.loginId.toLowerCase(), account);
}

export function registerDevUser(account: DevAccount) {
  registry.set(account.loginId.toLowerCase(), account);
}

export function findDevUser(
  loginId: string,
  password: string
): DevAccount | null {
  const account = registry.get(loginId.toLowerCase());
  if (!account) return null;
  if (!account.password || account.password !== password) {
    return null;
  }
  return account;
}

export function findDevUserByLoginId(loginId: string): DevAccount | null {
  return registry.get(loginId.toLowerCase()) ?? null;
}
