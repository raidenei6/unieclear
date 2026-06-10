"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileSpreadsheet, Upload } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/shared/eclearance/Card";
import { Button } from "@/components/shared/eclearance/Button";
import { Input } from "@/components/shared/eclearance/Input";
import type { RosterImportResult } from "@/types/eclearance";

interface AdminStudentUploadPanelProps {
  totalRoster: number;
  withAccount: number;
  onUploadFile: (formData: FormData) => Promise<RosterImportResult>;
}

export function AdminStudentUploadPanel({
  totalRoster,
  withAccount,
  onUploadFile,
}: AdminStudentUploadPanelProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isPending, startTransition] = useTransition();
  const [fileName, setFileName] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [schoolYear, setSchoolYear] = useState("2025-2026");
  const [semester, setSemester] = useState("1");

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setFileName(file?.name ?? null);
    setMessage(null);
    setError(null);
  };

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    const file = inputRef.current?.files?.[0];
    if (!file) {
      setError("Select an Excel file first.");
      return;
    }

    setMessage(null);
    setError(null);
    const formData = new FormData();
    formData.set("file", file);
    formData.set("schoolYear", schoolYear);
    formData.set("semester", semester);

    startTransition(async () => {
      try {
        const result = await onUploadFile(formData);
        setMessage(
          `Imported ${result.imported} new, updated ${result.updated}. Total roster: ${result.total} students.`
        );
        setFileName(null);
        if (inputRef.current) inputRef.current.value = "";
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Upload failed.");
      }
    });
  };

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileSpreadsheet className="w-5 h-5" />
          Upload Student Excel
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground mb-4">
          Upload the official student list (.xlsx, .xls, or .csv). Rows are stored in
          Supabase via the API when <code className="text-xs">SUPABASE_SERVICE_ROLE_KEY</code>{" "}
          is configured. Offices see students when the registrar opens a clearance.
        </p>
        <p className="text-sm mb-4">
          Roster: <strong>{totalRoster}</strong> students · Login accounts:{" "}
          <strong>{withAccount}</strong>
        </p>
        <form onSubmit={handleUpload} className="space-y-4">
          {error && <p className="text-sm text-error text-center">{error}</p>}
          {message && (
            <p className="text-sm text-success text-center">{message}</p>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">School Year</label>
              <Input
                type="text"
                value={schoolYear}
                onChange={(e) => setSchoolYear(e.target.value)}
                placeholder="e.g., 2025-2026"
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Semester</label>
              <Input
                type="text"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                placeholder="e.g., 1, 2, or Summer"
                className="w-full"
              />
            </div>
          </div>
          <div className="border border-dashed border-border rounded-lg p-6 text-center">
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
              onChange={handleFileChange}
              className="block w-full text-sm text-muted-foreground file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:bg-primary file:text-primary-foreground file:cursor-pointer hover:file:opacity-90"
            />
            {fileName && (
              <p className="text-sm mt-3 text-foreground">
                Selected: <span className="font-medium">{fileName}</span>
              </p>
            )}
          </div>
          <Button type="submit" disabled={isPending || !fileName}>
            <Upload className="w-4 h-4" />
            {isPending ? "Uploading..." : "Import Students"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
