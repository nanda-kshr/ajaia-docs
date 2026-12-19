import { redirect } from "next/navigation";
import { db } from "@/db";
import { getCurrentSession } from "@/lib/auth";
import { listUserDocuments } from "@/lib/docs-service";
import { AppHeader } from "@/components/AppHeader";
import { DashboardClient } from "@/components/DashboardClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const { owned, shared } = await listUserDocuments(db, session.userId);

  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader user={{ name: session.name, email: session.email }} />
      <main>
        <DashboardClient initialOwned={owned} initialShared={shared} />
      </main>
    </div>
  );
}
