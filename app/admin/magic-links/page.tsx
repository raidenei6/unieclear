import { getSession } from "@/lib/auth";
import { requireAdmin } from "@/lib/middleware/auth";
import { listMagicLinks } from "@/lib/magic-link";
import {
  deleteMagicLinkAction,
  clearMagicLinksAction,
} from "@/lib/actions/admin-magic-link-actions";
import { AdminMagicLinksView } from "./_components/admin-magic-links-view";

export default async function AdminMagicLinksPage() {
  await requireAdmin();
  const session = await getSession();
  const campus = session!.campus;

  const links = await listMagicLinks(campus);

  return (
    <AdminMagicLinksView
      initialLinks={links}
      assignedCampus={campus}
      onDelete={deleteMagicLinkAction}
      onClearAll={clearMagicLinksAction}
    />
  );
}
