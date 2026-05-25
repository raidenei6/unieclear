import { fetchInternalApi } from "@/lib/server-fetch";
import type { AdminUser } from "@/types/eclearance";
import { AdminStudentsView } from "./_components/admin-students-view";

export default async function AdminStudentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams();
  if (params.q) query.set("q", params.q);
  if (params.campus) query.set("campus", params.campus);
  if (params.status) query.set("status", params.status);
  if (params.course) query.set("course", params.course);
  if (params.year) query.set("year", params.year);

  const { data: students } = await fetchInternalApi<{ data: AdminUser[] }>(
    `/api/admin/students?${query}`,
    { cache: "no-store" }
  );

  return <AdminStudentsView initialStudents={students} />;
}
