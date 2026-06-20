import { requireAdmin } from "@/lib/middleware/auth";
import { listPostgraduateEducationTitlesDirect } from "@/lib/supabase/queries";
import { AdminPostgraduateEducationView } from "./_components/admin-postgraduate-education-view";

export default async function AdminPostgraduateEducationPage() {
  await requireAdmin();

  const postgraduateEducationTitles = await listPostgraduateEducationTitlesDirect();

  return <AdminPostgraduateEducationView initialPostgraduateEducationTitles={postgraduateEducationTitles} />;
}
