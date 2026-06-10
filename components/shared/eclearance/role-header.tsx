"use client";

import { usePathname } from "next/navigation";
import { LogOut, UserCircle } from "lucide-react";
import { MENU } from "@/components/shared/eclearance/Sidebar";
import { ROLE_LABELS, type Role } from "@/lib/constants";

interface RoleHeaderProps {
  role: Role;
  userName?: string;
  campus?: string;
  onSignOut: () => Promise<void>;
}

function usePageTitle(role: Role): string {
  const pathname = usePathname();
  const items = MENU[role] ?? [];
  const match = items
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
  return match?.label ?? ROLE_LABELS[role];
}

export function RoleHeader({ role, userName, campus, onSignOut }: RoleHeaderProps) {
  const title = usePageTitle(role);

  return (
    <header className="fixed top-0 left-64 right-0 z-20 h-16 bg-white border-b border-[#ccc3d4] flex items-center justify-between px-8">
      <h1 className="font-heading text-xl font-semibold text-[#330070] truncate">
        {title}
      </h1>

      <div className="flex items-center gap-3">
        <div className="text-right">
          <p className="text-sm font-bold text-[#271900] truncate">
            {userName || "User"}
          </p>
          <p className="text-xs text-[#4a4452]">
            {ROLE_LABELS[role]}
            {campus ? ` · ${campus}` : ""}
          </p>
        </div>
        <div className="w-10 h-10 rounded-full bg-[#ffdea7] flex items-center justify-center overflow-hidden border border-[#7b7483]">
          <UserCircle className="h-6 w-6 text-[#4a4452]" />
        </div>
        <form action={onSignOut}>
          <button
            type="submit"
            className="p-2 text-[#4a4452] hover:bg-[#ffdea7] rounded-full transition-colors flex items-center justify-center"
            title="Sign out"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </form>
      </div>
    </header>
  );
}
