import { Suspense } from "react";
import { AdminShell } from "@/components/admin-shell";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<main className="grid min-h-screen place-items-center text-sm text-[var(--esk-muted)]">Loading your institute…</main>}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
