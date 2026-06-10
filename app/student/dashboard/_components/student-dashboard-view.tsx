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
import { CheckCircle, Clock, Download, XCircle } from "lucide-react";

interface StudentDashboardViewProps {
  data: StudentClearanceData;
}

export function StudentDashboardView({ data }: StudentDashboardViewProps) {
  const { studentInfo, clearanceData, offices } = data;
  const progress = Math.round(
    (clearanceData.cleared / clearanceData.totalOffices) * 100
  );

  return (
    <div className="p-8">
      {/* Page-level subheading + actions (global header handles title/profile) */}
      <div className="mb-8 flex items-center justify-between">
        <p className="text-sm text-[#4a4452]">
          {studentInfo.studentId} - {studentInfo.course} {studentInfo.year}
        </p>
        <Button className="bg-[#330070] text-white hover:bg-[#4b1d8f]" disabled={progress < 100}>
          <Download className="w-4 h-4" />
        </Button>
      </div>

      <Card className="rounded-xl shadow-sm border border-[#7b7483] overflow-hidden mb-6 bg-white">
          <CardHeader className="bg-gradient-to-r from-[#4b1d8f] to-[#330070] border-b border-[#4b1d8f]/20">
            <CardTitle className="text-white">Clearance Progress</CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <p className="text-xs text-[#4a4452] uppercase tracking-wider font-semibold">Academic Year</p>
                <p className="text-lg font-bold text-[#330070]">{clearanceData.schoolYear} - {clearanceData.semester}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-[#4a4452] uppercase tracking-wider font-semibold">Completion</p>
                <p className="text-3xl font-bold text-[#4b1d8f]">{progress}%</p>
              </div>
            </div>
            <div className="h-4 bg-gray-100 rounded-full overflow-hidden mb-6 shadow-inner">
              <div
                className="h-full bg-gradient-to-r from-[#4b1d8f] to-[#6b3dd8] transition-all duration-500 ease-out shadow-lg"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="grid grid-cols-3 gap-6">
              <div className="flex flex-col items-center p-4 bg-[#4b1d8f]/5 rounded-lg border border-[#4b1d8f]/10">
                <CheckCircle className="w-6 h-6 text-[#4b1d8f] mb-2" />
                <p className="text-2xl font-bold text-[#330070]">{clearanceData.cleared}</p>
                <p className="text-xs text-[#4a4452] uppercase tracking-wide">Cleared</p>
              </div>
              <div className="flex flex-col items-center p-4 bg-[#F4B942]/5 rounded-lg border border-[#F4B942]/10">
                <Clock className="w-6 h-6 text-[#F4B942] mb-2" />
                <p className="text-2xl font-bold text-[#330070]">{clearanceData.notCleared}</p>
                <p className="text-xs text-[#4a4452] uppercase tracking-wide">Not Cleared</p>
              </div>
              <div className="flex flex-col items-center p-4 bg-[#ba1a1a]/5 rounded-lg border border-[#ba1a1a]/10">
                <XCircle className="w-6 h-6 text-[#ba1a1a] mb-2" />
                <p className="text-2xl font-bold text-[#330070]">{clearanceData.pending}</p>
                <p className="text-xs text-[#4a4452] uppercase tracking-wide">On-Hold</p>
              </div>
            </div>
          </CardContent>
        </Card>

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
                              : office.status === "Hold"
                                ? "on-hold"
                                : "not-cleared"
                        }
                        className="px-2 py-1 bg-[#4b1d8f]/10 text-[#271900] border border-[#4b1d8f]/20 rounded text-[10px] font-bold uppercase"
                      >
                        {office.status === "Hold" ? "On-Hold" : office.status === "Pending" ? "Not Cleared" : office.status}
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
    </div>
  );
}
