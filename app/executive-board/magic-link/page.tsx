import { redirect } from "next/navigation";

export default async function ExecutiveBoardMagicLinkPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const params = await searchParams;
  redirect(`/api/executive-board/magic-link?token=${params.token}`);
}
