"use client";

import { useState } from "react";
import { FileCheck, Plus, TrendingUp } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/shared/eclearance/Card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/shared/eclearance/Table";
import { Button } from "@/components/shared/eclearance/Button";
import { Input } from "@/components/shared/eclearance/Input";
import { Select } from "@/components/shared/eclearance/Select";
import { Badge } from "@/components/shared/eclearance/Badge";
import { CAMPUSES, SEMESTERS } from "@/lib/constants";
import type { ClearanceCycle } from "@/types/eclearance";

const STATS = [
  { label: "Active Clearances", value: "2", icon: FileCheck, color: "bg-success" },
  { label: "Total Students", value: "200", icon: TrendingUp, color: "bg-secondary" },
  { label: "Cleared Students", value: "145", icon: FileCheck, color: "bg-primary" },
  { label: "Completion Rate", value: "73%", icon: TrendingUp, color: "bg-pending" },
];

interface RegistrarDashboardViewProps {
  initialClearances: ClearanceCycle[];
}

export function RegistrarDashboardView({
  initialClearances,
}: RegistrarDashboardViewProps) {
  const [clearances, setClearances] = useState(initialClearances);
  const [schoolYear, setSchoolYear] = useState("2024-2025");
  const [semester, setSemester] = useState<string>(SEMESTERS[0]);
  const [selectedCampus, setSelectedCampus] = useState<string>(CAMPUSES[0].value);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setClearances([
      {
        id: clearances.length + 1,
        schoolYear,
        semester,
        campus: selectedCampus,
        status: "Active",
        students: 0,
        cleared: 0,
      },
      ...clearances,
    ]);
  };

  return (
    <div className="max-w-[1440px] mx-auto p-8">
      <div className="mb-8">
        <h1 className="font-heading text-2xl font-semibold mb-2">Registrar Dashboard</h1>
        <p className="text-muted-foreground">
          Manage clearance cycles and monitor student progress
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {STATS.map((stat) => (
          <Card key={stat.label}>
            <div className="flex items-center gap-4">
              <div className={`w-12 h-12 ${stat.color} rounded-lg flex items-center justify-center`}>
                <stat.icon className="w-6 h-6 text-white" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{stat.label}</p>
                <p className="text-2xl font-semibold">{stat.value}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Create New Clearance</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate}>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <div>
                <label className="block text-sm mb-2">School Year *</label>
                <Input value={schoolYear} onChange={(e) => setSchoolYear(e.target.value)} required />
              </div>
              <div>
                <label className="block text-sm mb-2">Semester *</label>
                <Select value={semester} onChange={(e) => setSemester(e.target.value)}>
                  {SEMESTERS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="block text-sm mb-2">Campus *</label>
                <Select value={selectedCampus} onChange={(e) => setSelectedCampus(e.target.value)}>
                  {CAMPUSES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <Button type="submit">
              <Plus className="w-4 h-4" />
              Create Clearance
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Active Clearance Cycles</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>School Year</TableHead>
                <TableHead>Semester</TableHead>
                <TableHead>Campus</TableHead>
                <TableHead>Students</TableHead>
                <TableHead>Cleared</TableHead>
                <TableHead>Progress</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {clearances.map((c) => {
                const progress =
                  c.students > 0 ? Math.round((c.cleared / c.students) * 100) : 0;
                return (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.schoolYear}</TableCell>
                    <TableCell>{c.semester}</TableCell>
                    <TableCell>{c.campus}</TableCell>
                    <TableCell>{c.students}</TableCell>
                    <TableCell>{c.cleared}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                          <div className="h-full bg-success" style={{ width: `${progress}%` }} />
                        </div>
                        <span className="text-sm font-mono">{progress}%</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={c.status === "Active" ? "active" : "inactive"}>
                        {c.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
