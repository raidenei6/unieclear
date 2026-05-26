import { registerDevUser } from "@/lib/dev-user-registry";
import { ROLES } from "@/lib/constants";
import type {
  CampusAdmin,
  CreateCampusAdminInput,
  SuperAdminDashboardStats,
} from "@/types/eclearance";

const campusAdmins: CampusAdmin[] = [
  {
    id: 1,
    adminId: "CADMIN-10001",
    firstName: "Admin",
    lastName: "User",
    campus: "BISU Main",
    status: "Active",
  },
];

function getNextId(): number {
  return campusAdmins.reduce((max, a) => Math.max(max, a.id), 0) + 1;
}

export type CampusAdminFilters = {
  q?: string;
  campus?: string;
  status?: string;
};

export function listCampusAdmins(
  filters: CampusAdminFilters = {}
): CampusAdmin[] {
  let result = [...campusAdmins];

  const q = filters.q?.trim().toLowerCase();
  if (q) {
    result = result.filter(
      (a) =>
        a.adminId.toLowerCase().includes(q) ||
        a.firstName.toLowerCase().includes(q) ||
        a.lastName.toLowerCase().includes(q) ||
        a.campus.toLowerCase().includes(q)
    );
  }

  if (filters.campus && filters.campus !== "all") {
    result = result.filter((a) => a.campus === filters.campus);
  }

  if (filters.status && filters.status !== "all") {
    result = result.filter(
      (a) => a.status.toLowerCase() === filters.status!.toLowerCase()
    );
  }

  return result;
}

export function createCampusAdmin(input: CreateCampusAdminInput): CampusAdmin {
  const adminId = input.adminId.trim();

  const existing = campusAdmins.find(
    (a) => a.adminId.toLowerCase() === adminId.toLowerCase()
  );
  if (existing) {
    throw new Error("A campus admin with this ID already exists.");
  }

  const admin: CampusAdmin = {
    id: getNextId(),
    adminId,
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    campus: input.campus,
    status: "Active",
  };

  campusAdmins.unshift(admin);

  registerDevUser({
    loginId: adminId,
    password: input.password,
    role: ROLES.ADMIN,
    campus: input.campus,
    name: `${admin.firstName} ${admin.lastName}`,
  });

  return admin;
}

export function getSuperAdminDashboardStats(): SuperAdminDashboardStats {
  const active = campusAdmins.filter((a) => a.status === "Active");
  const campuses = new Set(active.map((a) => a.campus));

  return [
    {
      label: "Campus Admins",
      value: String(campusAdmins.length),
      color: "bg-primary",
    },
    {
      label: "Active Admins",
      value: String(active.length),
      color: "bg-secondary",
    },
    {
      label: "Campuses Covered",
      value: String(campuses.size),
      color: "bg-success",
    },
    {
      label: "Total Campuses",
      value: "3",
      color: "bg-pending",
    },
  ];
}
