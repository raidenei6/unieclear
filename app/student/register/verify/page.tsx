import { StudentOTPVerifyForm } from "./_components/student-otp-verify-form";

export default function StudentOTPVerifyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  return <StudentOTPVerifyForm searchParams={searchParams} />;
}
