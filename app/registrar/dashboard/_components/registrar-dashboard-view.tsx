"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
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
import { SEMESTERS } from "@/lib/constants";
import type { ClearanceCycle, CreateClearanceInput } from "@/types/eclearance";

interface RegistrarDashboardViewProps {
  initialClearances: ClearanceCycle[];
  assignedCampus: string;
  onCreateClearance: (data: CreateClearanceInput) => Promise<void>;
}

export function RegistrarDashboardView({
  initialClearances,
  assignedCampus,
  onCreateClearance,
}: RegistrarDashboardViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [clearances, setClearances] = useState(initialClearances);
  const [schoolYear, setSchoolYear] = useState("2024-2025");
  const [semester, setSemester] = useState<string>(SEMESTERS[0]);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setClearances(initialClearances);
  }, [initialClearances]);

  const activeCount = clearances.filter((c) => c.status === "Active").length;
  const totalStudents = clearances.reduce((sum, c) => sum + c.students, 0);
  const totalCleared = clearances.reduce((sum, c) => sum + c.cleared, 0);
  const completionRate =
    totalStudents > 0 ? Math.round((totalCleared / totalStudents) * 100) : 0;

  const stats = [
    { label: "Active Clearances", value: String(activeCount), icon: FileCheck, color: "bg-success" },
    { label: "Total Students", value: String(totalStudents), icon: TrendingUp, color: "bg-secondary" },
    { label: "Cleared Students", value: String(totalCleared), icon: FileCheck, color: "bg-primary" },
    { label: "Completion Rate", value: `${completionRate}%`, icon: TrendingUp, color: "bg-pending" },
  ];

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    startTransition(async () => {
      try {
        await onCreateClearance({ schoolYear, semester });
        router.refresh();
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : "Failed to create clearance."
        );
      }
    });
  };

  return (
    <div className="max-w-[1440px] mx-auto p-8">
      <div className="mb-8">
        <h1 className="font-heading text-2xl font-semibold mb-2">Registrar Dashboard</h1>
        <p className="text-muted-foreground">
          Create clearance cycles for {assignedCampus}. Each office on campus will receive student evaluations.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map((stat) => (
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
            {formError && (
              <p className="text-sm text-error mb-4 text-center">{formError}</p>
            )}
            <p className="text-sm text-muted-foreground mb-4">
              Creating a clearance sends pending evaluations to all offices (Library, Faculty, SSG, etc.) for students at your campus.
            </p>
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
                <label className="block text-sm mb-2">Campus</label>
                <Input value={assignedCampus} disabled />
              </div>
            </div>
            <Button type="submit" disabled={isPending}>
              <Plus className="w-4 h-4" />
              {isPending ? "Creating..." : "Create Clearance"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Clearance Cycles</CardTitle>
        </CardHeader>
        <CardContent>
          {clearances.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              No clearance cycles yet. Create one to notify all offices.
            </p>
          ) : (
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
          )}
        </CardContent>
      </Card>
    </div>
  );
}
