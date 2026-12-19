import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { PortalHeader } from "@/components/portal-header";
import { getSession } from "@/lib/auth/session";

export const instant = false;

export default async function PortalLayout({ children }: { children: ReactNode }) {
  const user = await getSession();
  if (!user) redirect("/");

  return (
    <div className="app-container">
      <PortalHeader user={user} />
      {children}
    </div>
  );
}