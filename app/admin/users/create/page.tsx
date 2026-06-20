import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { listOfficesDirect, listSystemsDirect, listRolesDirect, listPostgraduateEducationTitlesDirect } from "@/lib/supabase/queries";
import { CreateUserPageView } from "./_components/create-user-page-view";

export default async function CreateUserPage() {
  const session = await getSession();
  
  if (!session || session.role !== "admin") {
    redirect("/admin/dashboard");
  }

  const assignedCampus = session!.campus;
  const offices = await listOfficesDirect(assignedCampus);
  const officeOptions = offices
    .filter((o) => o.isActive)
    .map((o) => ({ value: o.officeKey, label: o.title }));

  const systems = await listSystemsDirect(assignedCampus);
  const systemOptions = systems
    .filter((s) => s.isActive)
    .map((s) => ({ value: s.systemKey, label: s.title }));

  const roles = await listRolesDirect();
  const roleOptions = roles.map((r) => ({
    value: r.role_name,
    label: r.display_name,
  }));

  const postgraduateEducationTitles = await listPostgraduateEducationTitlesDirect();
  const postgraduateEducationOptions = postgraduateEducationTitles.map((pet) => ({
    value: String(pet.id),
    label: pet.title,
  }));

  return (
    <CreateUserPageView
      assignedCampus={assignedCampus}
      officeOptions={officeOptions}
      systemOptions={systemOptions}
      roleOptions={roleOptions}
      postgraduateEducationOptions={postgraduateEducationOptions}
    />
  );
}
