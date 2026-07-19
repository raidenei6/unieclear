import { getSession } from "@/lib/auth";
import { requireOffice } from "@/lib/middleware/auth";
import { OfficeProfileView } from "./_components/office-profile-view";

export default async function OfficeProfilePage() {
  await requireOffice();
  const session = await getSession();

  return (
    <OfficeProfileView
      userId={session?.userId ?? ""}
      email={session?.email ?? ""}
    />
  );
}
