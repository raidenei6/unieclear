import Link from "next/link";
import { Button } from "@/components/shared/eclearance/Button";

export default function UnauthorizedPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-8 text-center">
      <h1 className="font-heading text-2xl font-semibold mb-2">Unauthorized</h1>
      <p className="text-muted-foreground mb-6 max-w-md">
        You do not have permission to access this page.
      </p>
      <Link href="/login">
        <Button>Back to Login</Button>
      </Link>
    </div>
  );
}
