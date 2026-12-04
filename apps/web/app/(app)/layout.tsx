import type { ReactNode } from "react";
import { AppHeader } from "@/components/app/app-header";
import { AuthGate } from "@/components/auth/auth-gate";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGate>
      <div className="flex flex-1 flex-col bg-zinc-50 font-sans dark:bg-black">
        <AppHeader />
        <main className="flex flex-1 flex-col">{children}</main>
      </div>
    </AuthGate>
  );
}
