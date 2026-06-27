"use client";

import React, { useState, useTransition, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, ChevronDown, ChevronUp, Filter, TrendingUp, Users, CheckCircle, AlertCircle, Clock } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/shared/eclearance/Card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/shared/eclearance/Table";
import { Input } from "@/components/shared/eclearance/Input";
import { Badge } from "@/components/shared/eclearance/Badge";
import { Button } from "@/components/shared/eclearance/Button";
import { Select } from "@/components/shared/eclearance/Select";
import type { MonitoringStudent, RosterPeriod } from "@/types/eclearance";

interface MonitoringViewProps {
  students: MonitoringStudent[];
  campus: string;
  schoolYear: string | null;
  semester: string | null;
  clearanceType: string | null;
  availablePeriods: RosterPeriod[];
}

export function MonitoringView({ 
  students, 
  campus, 
  schoolYear, 
  semester, 
  clearanceType,
  availablePeriods 
}: MonitoringViewProps) {
  const router = useRouter();
  const params = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [expandedRows, setExpandedRows] = useState<Set<number>>(new Set());
  const [showFilters, setShowFilters] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<MonitoringStudent | null>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState("");
  const [selectedYear, setSelectedYear] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  const [selectedPendingOffice, setSelectedPendingOffice] = useState("");
  const [selectedClearanceType, setSelectedClearanceType] = useState(params.get("clearanceType") || "");
  const [searchQuery, setSearchQuery] = useState(params.get("q") || "");
  const [sortBy, setSortBy] = useState<"name" | "progress" | "pending" | "lastUpdated">("progress");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  // Calculate analytics
  const analytics = useMemo(() => {
    const total = students.length;
    const completed = students.filter(s => s.cleared === s.totalOffices).length;
    const inProgress = students.filter(s => s.cleared > 0 && s.cleared < s.totalOffices && s.notCleared === 0).length;
    const issues = students.filter(s => s.notCleared > 0).length;
    const notStarted = students.filter(s => s.cleared === 0).length;
    const avgCompletion = total > 0 
      ? Math.round(students.reduce((sum, s) => sum + (s.cleared / s.totalOffices) * 100, 0) / total)
      : 0;

    // Office bottleneck analytics
    const officePendingCounts = new Map<string, number>();
    students.forEach(student => {
      student.officeStatuses.forEach(os => {
        if (os.status === "Pending") {
          officePendingCounts.set(os.officeName, (officePendingCounts.get(os.officeName) || 0) + 1);
        }
      });
    });

    const bottlenecks = Array.from(officePendingCounts.entries())
      .map(([officeName, count]) => ({ officeName, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return { total, completed, inProgress, issues, notStarted, avgCompletion, bottlenecks };
  }, [students]);

  // Get unique courses and years for filters
  const uniqueCourses = useMemo(() => {
    const courses = new Set(students.map(s => s.course));
    return Array.from(courses).sort();
  }, [students]);

  const uniqueYears = useMemo(() => {
    const years = new Set(students.map(s => s.year));
    return Array.from(years).sort();
  }, [students]);

  // Get unique offices for pending filter
  const uniqueOffices = useMemo(() => {
    const offices = new Set<string>();
    students.forEach(student => {
      student.officeStatuses.forEach(os => {
        if (os.status === "Pending") {
          offices.add(os.officeName);
        }
      });
    });
    return Array.from(offices).sort();
  }, [students]);

  // Apply filters and sorting
  const filteredStudents = useMemo(() => {
    let filtered = [...students];

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(s =>
        s.name.toLowerCase().includes(q) ||
        s.studentId.toLowerCase().includes(q)
      );
    }

    if (selectedCourse) {
      filtered = filtered.filter(s => s.course === selectedCourse);
    }

    if (selectedYear) {
      filtered = filtered.filter(s => s.year === selectedYear);
    }

    if (selectedStatus) {
      if (selectedStatus === "completed") {
        filtered = filtered.filter(s => s.cleared === s.totalOffices);
      } else if (selectedStatus === "in-progress") {
        filtered = filtered.filter(s => s.cleared > 0 && s.cleared < s.totalOffices && s.notCleared === 0);
      } else if (selectedStatus === "issues") {
        filtered = filtered.filter(s => s.notCleared > 0);
      } else if (selectedStatus === "not-started") {
        filtered = filtered.filter(s => s.cleared === 0);
      }
    }

    if (selectedPendingOffice) {
      filtered = filtered.filter(s =>
        s.officeStatuses.some(os => os.officeName === selectedPendingOffice && os.status === "Pending")
      );
    }

    // Apply sorting
    filtered.sort((a, b) => {
      let comparison = 0;
      if (sortBy === "name") {
        comparison = a.name.localeCompare(b.name);
      } else if (sortBy === "progress") {
        const aProgress = (a.cleared / a.totalOffices) * 100;
        const bProgress = (b.cleared / b.totalOffices) * 100;
        comparison = aProgress - bProgress;
      } else if (sortBy === "pending") {
        comparison = a.pending - b.pending;
      } else if (sortBy === "lastUpdated") {
        comparison = new Date(a.lastUpdated || 0).getTime() - new Date(b.lastUpdated || 0).getTime();
      }
      return sortOrder === "asc" ? comparison : -comparison;
    });

    return filtered;
  }, [students, searchQuery, selectedCourse, selectedYear, selectedStatus, selectedPendingOffice, sortBy, sortOrder]);

  const toggleRow = (id: number) => {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedRows(newExpanded);
  };

  const updateFilters = () => {
    const urlParams = new URLSearchParams();
    // Keep existing period params from URL
    if (params.get("schoolYear")) urlParams.set("schoolYear", params.get("schoolYear")!);
    if (params.get("semester")) urlParams.set("semester", params.get("semester")!);
    if (selectedClearanceType) urlParams.set("clearanceType", selectedClearanceType);
    if (searchQuery) urlParams.set("q", searchQuery);
    if (selectedCourse) urlParams.set("course", selectedCourse);
    if (selectedYear) urlParams.set("year", selectedYear);
    if (selectedStatus) urlParams.set("status", selectedStatus);
    if (selectedPendingOffice) urlParams.set("pendingOffice", selectedPendingOffice);

    startTransition(() => {
      router.replace(`/registrar/monitoring?${urlParams.toString()}`, { scroll: false });
    });
  };

  const clearFilters = () => {
    setSelectedCourse("");
    setSelectedYear("");
    setSelectedStatus("");
    setSelectedPendingOffice("");
    setSelectedClearanceType("");
    setSearchQuery("");
    
    // Force a refresh by removing all filter params except period
    const urlParams = new URLSearchParams();
    if (params.get("schoolYear")) urlParams.set("schoolYear", params.get("schoolYear")!);
    if (params.get("semester")) urlParams.set("semester", params.get("semester")!);
    
    startTransition(() => {
      router.replace(`/registrar/monitoring?${urlParams.toString()}`, { scroll: false });
    });
  };

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case "Cleared": return "cleared";
      case "Pending": return "pending";
      case "Not Cleared": return "not-cleared";
      case "Hold": return "hold";
      default: return "pending";
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Cleared": return "bg-success";
      case "Pending": return "bg-pending";
      case "Not Cleared": return "bg-error";
      case "Hold": return "bg-secondary";
      default: return "bg-muted";
    }
  };

  return (
    <div className="p-8">
        <div className="mb-8">
          <h1 className="font-heading text-2xl font-semibold mb-2">
            Clearance Monitoring
          </h1>
          <p className="text-muted-foreground">
            Student clearance status for <span className="font-medium">{campus}</span>
            {schoolYear && semester && (
              <span className="ml-2">
                • {schoolYear} • {semester}
              </span>
            )}
          </p>
        </div>

      {/* Analytics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center">
                <Users className="w-6 h-6 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Students</p>
                <p className="text-2xl font-semibold">{analytics.total}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-success/10 rounded-lg flex items-center justify-center">
                <CheckCircle className="w-6 h-6 text-success" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Completed</p>
                <p className="text-2xl font-semibold">{analytics.completed}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-pending/10 rounded-lg flex items-center justify-center">
                <Clock className="w-6 h-6 text-pending" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">In Progress</p>
                <p className="text-2xl font-semibold">{analytics.inProgress}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-error/10 rounded-lg flex items-center justify-center">
                <AlertCircle className="w-6 h-6 text-error" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Issues</p>
                <p className="text-2xl font-semibold">{analytics.issues}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Average Completion & Bottlenecks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Average Completion Rate</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="flex-1 h-4 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-success transition-all duration-500"
                  style={{ width: `${analytics.avgCompletion}%` }}
                />
              </div>
              <span className="text-2xl font-bold">{analytics.avgCompletion}%</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Office Bottlenecks</CardTitle>
          </CardHeader>
          <CardContent>
            {analytics.bottlenecks.length > 0 ? (
              <div className="space-y-2">
                {analytics.bottlenecks.map(({ officeName, count }) => (
                  <div key={officeName} className="flex items-center justify-between">
                    <span className="text-sm">{officeName}</span>
                    <Badge variant="pending">{count} pending</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No pending clearances</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Main Table Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-4">
            <CardTitle>Student Clearance Status</CardTitle>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowFilters(!showFilters)}
              >
                <Filter className="w-4 h-4 mr-2" />
                Filters
              </Button>
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Search Student ID or Name..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
          </div>

          {/* Expandable Filters */}
          {showFilters && (
            <div className="mt-4 p-4 bg-muted/50 rounded-lg space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm mb-2">Clearance Type</label>
                  <Select
                    value={selectedClearanceType}
                    onChange={(e) => setSelectedClearanceType(e.target.value)}
                  >
                    <option value="">All Types</option>
                    <option value="GRADUATING">Graduating</option>
                    <option value="NON GRADUATING">Non Graduating</option>
                    <option value="INTERNAL">Internal</option>
                  </Select>
                </div>
                <div>
                  <label className="block text-sm mb-2">Course</label>
                  <Select
                    value={selectedCourse}
                    onChange={(e) => setSelectedCourse(e.target.value)}
                  >
                    <option value="">All Courses</option>
                    {uniqueCourses.map(course => (
                      <option key={course} value={course}>{course}</option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="block text-sm mb-2">Year Level</label>
                  <Select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(e.target.value)}
                  >
                    <option value="">All Years</option>
                    {uniqueYears.map(year => (
                      <option key={year} value={year}>{year}</option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="block text-sm mb-2">Overall Status</label>
                  <Select
                    value={selectedStatus}
                    onChange={(e) => setSelectedStatus(e.target.value)}
                  >
                    <option value="">All Statuses</option>
                    <option value="completed">Completed</option>
                    <option value="in-progress">In Progress</option>
                    <option value="issues">Issues</option>
                    <option value="not-started">Not Started</option>
                  </Select>
                </div>
                <div>
                  <label className="block text-sm mb-2">Pending at Office</label>
                  <Select
                    value={selectedPendingOffice}
                    onChange={(e) => setSelectedPendingOffice(e.target.value)}
                  >
                    <option value="">All Offices</option>
                    {uniqueOffices.map(office => (
                      <option key={office} value={office}>{office}</option>
                    ))}
                  </Select>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div>
                  <label className="block text-sm mb-2">Sort By</label>
                  <Select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as any)}
                  >
                    <option value="progress">Progress</option>
                    <option value="name">Name</option>
                    <option value="pending">Pending Count</option>
                    <option value="lastUpdated">Last Updated</option>
                  </Select>
                </div>
                <div>
                  <label className="block text-sm mb-2">Order</label>
                  <Select
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value as any)}
                  >
                    <option value="desc">Descending</option>
                    <option value="asc">Ascending</option>
                  </Select>
                </div>
                <Button onClick={updateFilters} className="mt-6">
                  Apply Filters
                </Button>
                <Button 
                  variant="outline" 
                  onClick={clearFilters}
                  className="mt-6"
                >
                  Clear
                </Button>
              </div>
            </div>
          )}
        </CardHeader>
        <CardContent className={isPending ? "opacity-60" : ""}>
          {filteredStudents.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              No students found matching the current filters.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8"></TableHead>
                  <TableHead>Student ID</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Course</TableHead>
                  <TableHead>Year</TableHead>
                  <TableHead>Progress</TableHead>
                  <TableHead className="text-center">Cleared</TableHead>
                  <TableHead className="text-center">Pending</TableHead>
                  <TableHead className="text-center">Issues</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredStudents.map((student) => {
                  const progress = Math.round(
                    (student.cleared / student.totalOffices) * 100
                  );
                  const overallStatus =
                    progress === 100
                      ? "Completed"
                      : student.notCleared > 0
                        ? "Issues"
                        : "In Progress";
                  const isExpanded = expandedRows.has(student.id);

                  return (
                    <React.Fragment key={student.id}>
                      <TableRow 
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => toggleRow(student.id)}
                      >
                        <TableCell>
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </TableCell>
                        <TableCell className="font-mono font-medium">
                          {student.studentId}
                        </TableCell>
                        <TableCell>{student.name}</TableCell>
                        <TableCell>{student.course}</TableCell>
                        <TableCell>{student.year}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden min-w-[60px]">
                              <div
                                className="h-full bg-success"
                                style={{ width: `${progress}%` }}
                              />
                            </div>
                            <span className="text-sm font-mono w-10">
                              {progress}%
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          <span className="inline-flex items-center justify-center w-8 h-8 bg-success/10 text-success rounded text-sm font-medium">
                            {student.cleared}
                          </span>
                        </TableCell>
                        <TableCell className="text-center">
                          <span className="inline-flex items-center justify-center w-8 h-8 bg-pending/10 text-pending rounded text-sm font-medium">
                            {student.pending}
                          </span>
                        </TableCell>
                        <TableCell className="text-center">
                          <span className="inline-flex items-center justify-center w-8 h-8 bg-error/10 text-error rounded text-sm font-medium">
                            {student.notCleared}
                          </span>
                        </TableCell>
                        <TableCell>
                          <Badge variant={getStatusBadgeVariant(overallStatus)}>
                            {overallStatus}
                          </Badge>
                        </TableCell>
                      </TableRow>
                      {isExpanded && (
                        <TableRow>
                          <TableCell colSpan={10} className="p-4 bg-muted/30">
                            <div className="space-y-4">
                              <div>
                                <div className="flex items-center justify-between mb-3">
                                  <h4 className="font-semibold">Office Status Details</h4>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedStudent(student);
                                      setShowDetailsModal(true);
                                    }}
                                  >
                                    View Full Details
                                  </Button>
                                </div>
                                <Table>
                                  <TableHeader>
                                    <TableRow>
                                      <TableHead>Office</TableHead>
                                      <TableHead>Status</TableHead>
                                      <TableHead>Date</TableHead>
                                      <TableHead>Remarks</TableHead>
                                    </TableRow>
                                  </TableHeader>
                                  <TableBody>
                                    {student.officeStatuses.map((os) => (
                                      <TableRow key={os.officeId}>
                                        <TableCell className="font-medium">{os.officeName}</TableCell>
                                        <TableCell>
                                          <Badge variant={getStatusBadgeVariant(os.status)}>
                                            {os.status}
                                          </Badge>
                                        </TableCell>
                                        <TableCell>
                                          {os.clearedAt 
                                            ? new Date(os.clearedAt).toLocaleDateString()
                                            : "-"
                                          }
                                        </TableCell>
                                        <TableCell className="max-w-xs truncate">
                                          {os.remarks || "-"}
                                        </TableCell>
                                      </TableRow>
                                    ))}
                                  </TableBody>
                                </Table>
                              </div>
                              {student.lastUpdated && (
                                <div className="text-sm text-muted-foreground">
                                  Last Updated: {new Date(student.lastUpdated).toLocaleString()}
                                </div>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </React.Fragment>
                  );
                })}
              </TableBody>
            </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Clearance Details Modal */}
      {showDetailsModal && selectedStudent && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-background rounded-lg p-4 md:p-6 max-w-3xl w-full shadow-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="font-semibold text-xl">Clearance Details</h3>
                <p className="text-sm text-muted-foreground">
                  {selectedStudent.studentId} • {selectedStudent.name}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowDetailsModal(false)}
              >
                Close
              </Button>
            </div>

            {/* Student Info */}
            <Card className="mb-6">
              <CardHeader>
                <CardTitle className="text-lg">Student Information</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Student ID</p>
                    <p className="font-medium">{selectedStudent.studentId}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Name</p>
                    <p className="font-medium">{selectedStudent.name}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Course</p>
                    <p className="font-medium">{selectedStudent.course}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Year</p>
                    <p className="font-medium">{selectedStudent.year}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">School Year</p>
                    <p className="font-medium">{selectedStudent.schoolYear}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Semester</p>
                    <p className="font-medium">{selectedStudent.semester}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Clearance Type</p>
                    <p className="font-medium">{selectedStudent.clearanceType}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Last Updated</p>
                    <p className="font-medium">
                      {selectedStudent.lastUpdated 
                        ? new Date(selectedStudent.lastUpdated).toLocaleString()
                        : "-"
                      }
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Progress Summary */}
            <Card className="mb-6">
              <CardHeader>
                <CardTitle className="text-lg">Clearance Progress</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-4 mb-4">
                  <div className="flex-1 h-4 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-success transition-all duration-500"
                      style={{ width: `${Math.round((selectedStudent.cleared / selectedStudent.totalOffices) * 100)}%` }}
                    />
                  </div>
                  <span className="text-xl font-bold">
                    {Math.round((selectedStudent.cleared / selectedStudent.totalOffices) * 100)}%
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div className="p-3 bg-success/10 rounded-lg">
                    <p className="text-2xl font-bold text-success">{selectedStudent.cleared}</p>
                    <p className="text-sm text-muted-foreground">Cleared</p>
                  </div>
                  <div className="p-3 bg-pending/10 rounded-lg">
                    <p className="text-2xl font-bold text-pending">{selectedStudent.pending}</p>
                    <p className="text-sm text-muted-foreground">Pending</p>
                  </div>
                  <div className="p-3 bg-error/10 rounded-lg">
                    <p className="text-2xl font-bold text-error">{selectedStudent.notCleared}</p>
                    <p className="text-sm text-muted-foreground">Issues</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Timeline */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Clearance Timeline</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {selectedStudent.officeStatuses
                    .sort((a, b) => {
                      if (!a.clearedAt) return 1;
                      if (!b.clearedAt) return -1;
                      return new Date(a.clearedAt).getTime() - new Date(b.clearedAt).getTime();
                    })
                    .map((office, index) => (
                      <div key={office.officeId} className="flex gap-4">
                        <div className="flex flex-col items-center">
                          <div className={`w-4 h-4 rounded-full ${
                            office.status === "Cleared" ? "bg-success" :
                            office.status === "Not Cleared" ? "bg-error" :
                            office.status === "Hold" ? "bg-secondary" :
                            "bg-pending"
                          }`} />
                          {index < selectedStudent.officeStatuses.length - 1 && (
                            <div className="w-0.5 h-full bg-muted min-h-[40px]" />
                          )}
                        </div>
                        <div className="flex-1 pb-4">
                          <div className="flex items-center justify-between">
                            <p className="font-medium">{office.officeName}</p>
                            <Badge variant={getStatusBadgeVariant(office.status)}>
                              {office.status}
                            </Badge>
                          </div>
                          {office.clearedAt && (
                            <p className="text-sm text-muted-foreground mt-1">
                              Cleared on {new Date(office.clearedAt).toLocaleString()}
                            </p>
                          )}
                          {office.remarks && (
                            <p className="text-sm text-muted-foreground mt-1 italic">
                              "{office.remarks}"
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
