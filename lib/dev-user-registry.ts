import { ROLES, type Role } from "@/lib/constants";

export type DevAccount = {
  email: string;
  password: string;
  role: Role;
  campus: string;
  name: string;
  office?: string;
};

const registry = new Map<string, DevAccount>();

const SEED: DevAccount[] = [
  {
    email: "admin@bisu.edu.ph",
    password: "password",
    role: ROLES.ADMIN,
    campus: "BISU Main",
    name: "Admin User",
  },
  {
    email: "juan@bisu.edu.ph",
    password: "password",
    role: ROLES.STUDENT,
    campus: "BISU Main",
    name: "Juan Dela Cruz",
  },
  {
    email: "maria@bisu.edu.ph",
    password: "password",
    role: ROLES.OFFICE,
    campus: "BISU Clarin",
    name: "Maria Santos",
    office: "library",
  },
  {
    email: "pedro@bisu.edu.ph",
    password: "password",
    role: ROLES.REGISTRAR,
    campus: "BISU Main",
    name: "Pedro Garcia",
  },
];

for (const account of SEED) {
  registry.set(account.email.toLowerCase(), account);
}

export function registerDevUser(account: DevAccount) {
  registry.set(account.email.toLowerCase(), account);
}

export function findDevUser(
  email: string,
  password: string
): DevAccount | null {
  const account = registry.get(email.toLowerCase());
  if (!account || account.password !== password) {
    return null;
  }
  return account;
}
