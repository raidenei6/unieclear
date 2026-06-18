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
  CheckCircle,
  Link2,
  ClipboardList,
  Plus,
} from "lucide-react";
import { ROLE_LABELS, type Role } from "@/lib/constants";

interface SidebarProps {
  role: Role;
  userName?: string;
  campus?: string;
  onSignOut: () => Promise<void>;
  /** Whether the off-canvas drawer is open on mobile. */
  mobileOpen?: boolean;
  /** Called to dismiss the drawer (backdrop tap / nav / logout). */
  onClose?: () => void;
}

export const MENU: Partial<
  Record<Role, { href: string; label: string; icon: typeof LayoutDashboard }[]>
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
    { href: "/admin/magic-links", label: "Magic Links", icon: Link2 },
    { href: "/admin/clearances", label: "Clearances", icon: FileCheck },
  ],
  registrar: [
    { href: "/registrar/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/registrar/clearances/create", label: "Create Clearance", icon: Plus },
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
    { href: "/student/requirements", label: "Office Requirements", icon: ClipboardList },
  ],
};

export function Sidebar({ role, userName, campus, onSignOut, mobileOpen = false, onClose }: SidebarProps) {
  const pathname = usePathname();
  const menuItems = MENU[role] ?? [];

  return (
    <>
      {/* Mobile backdrop */}
      <div
        className={cn(
          "fixed inset-0 z-30 bg-black/50 lg:hidden transition-opacity",
          mobileOpen ? "opacity-100" : "pointer-events-none opacity-0"
        )}
        onClick={onClose}
        aria-hidden="true"
      />
    <aside
      className={cn(
        "w-64 bg-[#4b1d8f] flex flex-col fixed h-full z-40 transition-transform duration-300 ease-in-out",
        "lg:translate-x-0 lg:z-10",
        mobileOpen ? "translate-x-0" : "-translate-x-full"
      )}
    >
      {/* Logo Section */}
      <div className="p-6 flex items-center gap-3">
        <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center overflow-hidden">
          <img
            src="https://bisu.edu.ph/wp-content/themes/gwt-wordpress-gwt-wordpress-26.0.0/images/bisu-logo2.png"
            alt="BISU Logo"
            className="w-8 h-8 object-contain"
          />
        </div>
        <div>
          <h1 className="font-bold text-white leading-tight text-lg">BISU</h1>
          <p className="text-xs text-white/70">E-Clearance System</p>
        </div>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 px-4 py-4 space-y-2">
        {menuItems.map((item) => {
          // Check if this item is the most specific match for the current pathname
          const isExactMatch = pathname === item.href;
          const isPrefixMatch = pathname.startsWith(`${item.href}/`);
          const hasMoreSpecificMatch = menuItems.some(
            (other) => other.href !== item.href && (pathname === other.href || pathname.startsWith(`${other.href}/`))
          );
          const active = isExactMatch || (isPrefixMatch && !hasMoreSpecificMatch);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={cn(
                "flex items-center gap-3 px-4 py-3 rounded-lg group transition-colors",
                active
                  ? "text-white bg-white/10"
                  : "text-white/70 hover:text-white hover:bg-white/5"
              )}
            >
              <item.icon className="h-5 w-5" />
              <span className="font-medium text-sm">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Sidebar Footer: Profile and Logout */}
      <div className="p-4 border-t border-white/10">
        <div className="bg-white/10 rounded-xl p-3 flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center overflow-hidden">
            <UserCircle className="h-6 w-6 text-white" />
          </div>
          <div className="overflow-hidden flex-1">
            <p className="text-sm font-bold text-white truncate">{userName || "User"}</p>
            <p className="text-xs text-white/70">{ROLE_LABELS[role]}</p>
            {campus && (
              <p className="text-[10px] text-white/50">{campus}</p>
            )}
          </div>
          <form action={onSignOut}>
            <button
              type="submit"
              className="text-white/70 hover:text-white transition-colors flex flex-col items-center justify-center"
              title="Logout"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </form>
        </div>
      </div>
    </aside>
    </>
  );
}
