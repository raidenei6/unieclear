"use client";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/shared/eclearance/Card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/shared/eclearance/Table";
import { Button } from "@/components/shared/eclearance/Button";
import { Badge } from "@/components/shared/eclearance/Badge";
import type { StudentClearanceData } from "@/types/eclearance";
import { CheckCircle, Clock, Download, XCircle, History, Settings, LogOut, User } from "lucide-react";

interface StudentDashboardViewProps {
  data: StudentClearanceData;
  studentName?: string;
  campus?: string;
  onSignOut: () => Promise<void>;
}

export function StudentDashboardView({ data, studentName = "Student", campus = "BISU Main", onSignOut }: StudentDashboardViewProps) {
  const { studentInfo, clearanceData, offices } = data;
  const progress = Math.round(
    (clearanceData.cleared / clearanceData.totalOffices) * 100
  );

  return (
    <div className="flex min-h-screen bg-[#fef7ff]">
      {/* Sidebar Navigation */}
      <aside className="w-64 bg-[#4b1d8f] flex flex-col fixed h-full z-10">
        {/* Logo Section */}
        <div className="p-6 flex items-center gap-3">
          <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center text-white">
            <CheckCircle className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-bold text-white leading-tight text-lg">BISU</h1>
            <p className="text-xs text-white/70">E-Clearance System</p>
          </div>
        </div>

        {/* Nav Links */}
        <nav className="flex-1 px-4 py-4 space-y-2">
          <a className="flex items-center gap-3 px-4 py-3 text-white bg-white/10 rounded-lg group" href="/student/dashboard">
            <CheckCircle className="h-5 w-5" />
            <span className="font-medium text-sm">Dashboard</span>
          </a>
          <a className="flex items-center gap-3 px-4 py-3 text-white/70 hover:text-white hover:bg-white/5 rounded-lg transition-colors group" href="#">
            <History className="h-5 w-5" />
            <span className="font-medium text-sm">Clearance History</span>
          </a>
        </nav>

        {/* Sidebar Footer: Profile and Logout */}
        <div className="p-4 border-t border-white/10">
          <div className="bg-white/10 rounded-xl p-3 flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center overflow-hidden">
              <User className="h-6 w-6 text-white" />
            </div>
            <div className="overflow-hidden flex-1">
              <p className="text-sm font-bold text-white truncate">{studentName}</p>
              <p className="text-xs text-white/70">Student</p>
              <p className="text-[10px] text-white/50">{campus}</p>
            </div>
            <button
              className="text-white/70 hover:text-white transition-colors flex flex-col items-center justify-center"
              title="Logout"
              onClick={onSignOut}
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="ml-64 flex-1 p-8">
        {/* Header Section */}
        <header className="mb-8 flex items-center justify-between border-b border-[#ccc3d4] pb-4">
          <div>
            <h2 className="text-2xl font-bold text-[#330070]">
              My Clearance
            </h2>
            <p className="text-sm text-[#4a4452] mt-1">
              {studentInfo.studentId} - {studentInfo.course} {studentInfo.year}
            </p>
          </div>
          <div className="flex items-center gap-3 ml-auto">
            <button
              className="p-2 text-[#4a4452] hover:bg-[#ffdea7] rounded-full transition-colors flex items-center justify-center"
              title="System Settings"
            >
              <Settings className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-3 ml-3">
              <div className="text-right">
                <p className="text-sm font-bold text-[#271900]">{studentName}</p>
                <p className="text-xs text-[#4a4452]">Student</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-[#ffdea7] flex items-center justify-center overflow-hidden border border-[#7b7483]">
                <User className="h-6 w-6 text-[#4a4452]" />
              </div>
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          <Card className="lg:col-span-2 rounded-xl shadow-sm border border-[#7b7483] overflow-hidden">
            <CardHeader className="bg-[#ffebce] border-b border-[#ffdea7]">
              <CardTitle className="text-[#271900]">Clearance Progress</CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              <div className="mb-6">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-[#4a4452]">
                    {clearanceData.schoolYear} - {clearanceData.semester}
                  </span>
                  <span className="text-2xl font-semibold text-[#330070]">{progress}%</span>
                </div>
                <div className="h-4 bg-[#ffdea7] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#4b1d8f] transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="text-center">
                  <div className="w-12 h-12 bg-[#4b1d8f]/10 rounded-full flex items-center justify-center mx-auto mb-2">
                    <CheckCircle className="w-6 h-6 text-[#4b1d8f]" />
                  </div>
                  <p className="text-2xl font-semibold text-[#271900]">{clearanceData.cleared}</p>
                  <p className="text-sm text-[#4a4452]">Cleared</p>
                </div>
                <div className="text-center">
                  <div className="w-12 h-12 bg-[#F4B942]/10 rounded-full flex items-center justify-center mx-auto mb-2">
                    <Clock className="w-6 h-6 text-[#F4B942]" />
                  </div>
                  <p className="text-2xl font-semibold text-[#271900]">{clearanceData.pending}</p>
                  <p className="text-sm text-[#4a4452]">Pending</p>
                </div>
                <div className="text-center">
                  <div className="w-12 h-12 bg-[#ba1a1a]/10 rounded-full flex items-center justify-center mx-auto mb-2">
                    <XCircle className="w-6 h-6 text-[#ba1a1a]" />
                  </div>
                  <p className="text-2xl font-semibold text-[#271900]">{clearanceData.notCleared}</p>
                  <p className="text-sm text-[#4a4452]">Not Cleared</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-xl shadow-sm border border-[#7b7483] overflow-hidden">
            <CardHeader className="bg-[#ffebce] border-b border-[#ffdea7]">
              <CardTitle className="text-[#271900]">Actions</CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-3">
              <Button className="w-full bg-[#330070] text-white hover:bg-[#4b1d8f]" disabled={progress < 100}>
                <Download className="w-4 h-4" />
                Download Clearance
              </Button>
              {progress < 100 && (
                <p className="text-xs text-center text-[#4a4452]">
                  Complete all clearances to download
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="rounded-xl shadow-sm border border-[#7b7483] overflow-hidden">
          <CardHeader className="bg-[#ffebce] border-b border-[#ffdea7]">
            <CardTitle className="text-[#271900]">Office-by-Office Status</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table className="w-full text-left border-collapse">
              <TableHeader>
                <TableRow className="bg-[#ffebce] text-[#4a4452] uppercase text-[11px] font-bold tracking-wider">
                  <TableHead className="px-6 py-4 border-b border-[#ffdea7]">Office</TableHead>
                  <TableHead className="px-6 py-4 border-b border-[#ffdea7]">Status</TableHead>
                  <TableHead className="px-6 py-4 border-b border-[#ffdea7]">Remarks</TableHead>
                  <TableHead className="px-6 py-4 border-b border-[#ffdea7]">Date Cleared</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-[#ffdea7] text-sm">
                {offices.map((office) => (
                  <TableRow key={office.id} className="hover:bg-[#fff2e1] transition-colors">
                    <TableCell className="px-6 py-4 font-medium text-[#271900]">{office.name}</TableCell>
                    <TableCell className="px-6 py-4">
                      <Badge
                        variant={
                          office.status === "Cleared"
                            ? "cleared"
                            : office.status === "Not Cleared"
                              ? "not-cleared"
                              : "pending"
                        }
                        className="px-2 py-1 bg-[#4b1d8f]/10 text-[#271900] border border-[#4b1d8f]/20 rounded text-[10px] font-bold uppercase"
                      >
                        {office.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-6 py-4 text-[#4a4452]">
                      {office.remarks || "-"}
                    </TableCell>
                    <TableCell className="px-6 py-4 text-[#4a4452]">
                      {office.clearedDate || "-"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
