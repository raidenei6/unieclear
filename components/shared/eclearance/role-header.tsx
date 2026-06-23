"use client";

import { usePathname } from "next/navigation";
import { Menu, UserCircle } from "lucide-react";
import { MENU } from "@/components/shared/eclearance/Sidebar";
import { ROLE_LABELS, type Role } from "@/lib/constants";

interface RoleHeaderProps {
  role: Role;
  userName?: string;
  campus?: string;
  designation?: string;
  /** Opens the mobile sidebar drawer. */
  onMenuClick?: () => void;
}

function usePageTitle(role: Role): string {
  const pathname = usePathname();
  const items = MENU[role] ?? [];
  const match = items
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
  return match?.label ?? ROLE_LABELS[role];
}

export function RoleHeader({ role, userName, campus, designation, onMenuClick }: RoleHeaderProps) {
  const title = usePageTitle(role);

  return (
    <header className="fixed top-0 left-0 lg:left-64 right-0 z-20 h-16 bg-white border-b border-[#ccc3d4] flex items-center justify-between gap-3 px-4 lg:px-8">
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={onMenuClick}
          className="lg:hidden -ml-1 p-2 rounded-lg text-[#4a4452] hover:bg-[#f4eefb]"
          aria-label="Open menu"
        >
          <Menu className="h-6 w-6" />
        </button>
        <h1 className="font-heading text-lg lg:text-xl font-semibold text-[#330070] truncate">
          {title}
        </h1>
      </div>

      <div className="flex items-center gap-3">
        <div className="text-right hidden sm:block">
          <p className="text-sm font-bold text-[#271900] truncate">
            {userName || "User"}
          </p>
          <p className="text-xs text-[#4a4452]">
            {designation || ROLE_LABELS[role]}
            {campus ? ` · ${campus}` : ""}
          </p>
        </div>
        <div className="w-10 h-10 rounded-full bg-[#4B1D8F] flex items-center justify-center overflow-hidden border border-[#7b7483] shrink-0">
          <UserCircle className="h-6 w-6 text-white" />
        </div>
      </div>
    </header>
  );
}
