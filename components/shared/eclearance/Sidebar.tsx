"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import {
  LayoutDashboard,
  Users,
  Building2,
  FileCheck,
  UserCircle,
  LogOut,
  GraduationCap,
} from "lucide-react";
import { ROLE_LABELS, type Role } from "@/lib/constants";

interface SidebarProps {
  role: Role;
  userName?: string;
  campus?: string;
  onSignOut: () => Promise<void>;
}

const MENU: Record<
  Role,
  { href: string; label: string; icon: typeof LayoutDashboard }[]
> = {
  super_admin: [
    { href: "/super-admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/super-admin/admins", label: "Campus Admins", icon: Users },
  ],
  admin: [
    { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/admin/users", label: "User Management", icon: Users },
    { href: "/admin/students", label: "Students", icon: GraduationCap },
    { href: "/admin/offices", label: "Offices", icon: Building2 },
    { href: "/admin/clearances", label: "Clearances", icon: FileCheck },
  ],
  registrar: [
    { href: "/registrar/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/registrar/clearances", label: "Clearance Management", icon: FileCheck },
    { href: "/registrar/monitoring", label: "Clearance Monitoring", icon: FileCheck },
  ],
  office: [
    { href: "/office/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/office/evaluations", label: "Student Evaluations", icon: FileCheck },
  ],
  student: [
    { href: "/student/dashboard", label: "My Clearance", icon: LayoutDashboard },
    { href: "/student/status", label: "Clearance Status", icon: FileCheck },
  ],
};

export function Sidebar({ role, userName, campus, onSignOut }: SidebarProps) {
  const pathname = usePathname();
  const menuItems = MENU[role];

  return (
    <div className="w-[280px] h-screen bg-sidebar border-r border-sidebar-border flex flex-col">
      <div className="p-6 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
            <GraduationCap className="w-6 h-6 text-primary-foreground" />
          </div>
          <div>
            <h2 className="font-heading font-semibold text-foreground">BISU</h2>
            <p className="text-xs text-muted-foreground">E-Clearance System</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
        {menuItems.map((item) => {
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-2.5 rounded transition-colors",
                active
                  ? "bg-sidebar-primary text-sidebar-primary-foreground"
                  : "text-sidebar-foreground hover:bg-sidebar-accent"
              )}
            >
              <item.icon className="w-5 h-5 flex-shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-sidebar-border">
        <div className="flex items-center gap-3 px-4 py-3 bg-sidebar-accent rounded mb-2">
          <UserCircle className="w-8 h-8 text-muted-foreground" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{userName || "User"}</p>
            <p className="text-xs text-muted-foreground">
              {ROLE_LABELS[role]}
            </p>
            {campus && (
              <p className="text-xs text-muted-foreground">{campus}</p>
            )}
          </div>
        </div>
        <form action={onSignOut}>
          <button
            type="submit"
            className="w-full flex items-center gap-3 px-4 py-2 text-muted-foreground hover:text-foreground hover:bg-sidebar-accent rounded transition-colors"
          >
            <LogOut className="w-5 h-5" />
            <span>Logout</span>
          </button>
        </form>
      </div>
    </div>
  );
}
