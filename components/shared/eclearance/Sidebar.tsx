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
  Server,
  Tag,
  Shield,
  Award,
  Star,
} from "lucide-react";
import { ROLE_LABELS, type Role } from "@/lib/constants";
import { useEffect, useMemo, useCallback, useState } from "react";

interface SidebarProps {
  role: Role;
  userName?: string;
  campus?: string;
  designation?: string;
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
    { href: "/admin/users/create", label: "Create User", icon: Plus },
    { href: "/admin/users", label: "User Management", icon: Users },
    { href: "/admin/students", label: "Students", icon: GraduationCap },
    { href: "/admin/organization", label: "Organization", icon: Building2 },
    { href: "/admin/office-management", label: "Office Management", icon: Building2 },
    { href: "/admin/department-management", label: "Department Management", icon: Building2 },
    { href: "/admin/colleges", label: "Colleges", icon: Building2 },
    { href: "/admin/position-management", label: "Position Management", icon: Award },
    { href: "/admin/system-management", label: "System Management", icon: Server },
    { href: "/admin/roles", label: "Designation", icon: Shield },
    { href: "/admin/clearance-types", label: "Clearance Types", icon: Tag },
    { href: "/admin/postgraduate-education", label: "Postgraduate Education", icon: Award },
    { href: "/admin/magic-links", label: "Magic Links", icon: Link2 },
  ],
  registrar: [
    { href: "/registrar/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/registrar/clearances/create", label: "Create Clearance", icon: Plus },
    { href: "/registrar/clearances", label: "Clearance Management", icon: FileCheck },
    { href: "/registrar/monitoring", label: "Clearance Monitoring", icon: FileCheck },
  ],
  office: [
    { href: "/office/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/office/users", label: "Create Signatory", icon: Users },
    { href: "/office/requirements", label: "Requirements", icon: ClipboardList },
  ],
  office_sub_user: [
    { href: "/office-signatory/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/office-signatory/executive-board", label: "Executive Board", icon: Users },
    { href: "/office-signatory/requirements", label: "Requirements", icon: ClipboardList },
    { href: "/office-signatory/clearances", label: "Clearances", icon: FileCheck },
  ],
  executive_board: [
    { href: "/executive-board/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/executive-board/requirements", label: "Requirements", icon: ClipboardList },
    { href: "/executive-board/clearances", label: "Clearances", icon: FileCheck },
  ],
  student: [
    { href: "/student/dashboard", label: "My Clearance", icon: LayoutDashboard },
    { href: "/student/status", label: "Clearance Status", icon: FileCheck },
    { href: "/student/requirements", label: "Office Requirements", icon: ClipboardList },
  ],
};

export function Sidebar({ role, userName, campus, designation, onSignOut, mobileOpen = false, onClose }: SidebarProps) {
  const pathname = usePathname();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  
  // Memoize menu items to prevent recalculation
  const menuItems = useMemo(() => MENU[role] ?? [], [role]);

  // Memoize active state calculation for each menu item
  const getActiveState = useCallback((href: string) => {
    const isExactMatch = pathname === href;
    const isPrefixMatch = pathname.startsWith(`${href}/`);
    const hasMoreSpecificMatch = menuItems.some(
      (other) => other.href !== href && (pathname === other.href || pathname.startsWith(`${other.href}/`))
    );
    return isExactMatch || (isPrefixMatch && !hasMoreSpecificMatch);
  }, [pathname, menuItems]);

  const handleLogoutClick = (e: React.FormEvent) => {
    e.preventDefault();
    setShowLogoutConfirm(true);
  };

  const handleLogoutConfirm = async () => {
    setShowLogoutConfirm(false);
    await onSignOut();
  };

  // Hide scrollbar for all browsers - only run once
  useEffect(() => {
    const style = document.createElement('style');
    style.textContent = `
      .scrollbar-hide::-webkit-scrollbar {
        display: none;
      }
      .scrollbar-hide {
        -ms-overflow-style: none;
        scrollbar-width: none;
      }
    `;
    document.head.appendChild(style);
    return () => {
      document.head.removeChild(style);
    };
  }, []);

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
      <div className="p-6 flex items-center gap-3 flex-shrink-0">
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

      {/* Nav Links - Scrollable */}
      <nav className="flex-1 px-4 py-4 space-y-2 overflow-y-auto scrollbar-hide">
        {menuItems.map((item) => {
          const active = getActiveState(item.href);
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

      {/* Separator Line */}
      <div className="border-t border-white/10 flex-shrink-0" />

      {/* Sidebar Footer: Profile and Logout - Fixed at bottom */}
      <div className="p-4 flex-shrink-0">
        <div className="bg-white/10 rounded-xl p-3 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center overflow-hidden flex-shrink-0">
            <UserCircle className="h-6 w-6 text-white" />
          </div>
          <div className="overflow-hidden flex-1 min-w-0">
            <p className="text-sm font-bold text-white truncate">{userName || "User"}</p>
            <p className="text-xs text-white/70">{designation || ROLE_LABELS[role]}</p>
            {campus && (
              <p className="text-[10px] text-white/50">{campus}</p>
            )}
          </div>
          {role !== 'student' && (
            <form onSubmit={handleLogoutClick}>
              <button
                type="submit"
                className="text-white/70 hover:text-white transition-colors flex flex-col items-center justify-center flex-shrink-0"
                title="Logout"
              >
                <LogOut className="h-5 w-5" />
              </button>
            </form>
          )}
        </div>
      </div>
    </aside>

    {/* Logout Confirmation Modal */}
    {showLogoutConfirm && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
        <div className="bg-white rounded-xl shadow-lg w-full max-w-md mx-4 p-6">
          <h2 className="text-lg font-semibold text-[#330070] mb-2">Confirm Logout</h2>
          <p className="text-sm text-[#4a4452] mb-6">Are you sure you want to log out?</p>
          <div className="flex gap-3 justify-end">
            <button
              type="button"
              onClick={() => setShowLogoutConfirm(false)}
              className="px-4 py-2 rounded-lg border border-[#ccc3d4] text-[#4a4452] hover:bg-[#f4eefb] transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleLogoutConfirm}
              className="px-4 py-2 rounded-lg bg-[#4B1D8F] text-white hover:bg-[#3a156f] transition-colors"
            >
              Logout
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  );
}
