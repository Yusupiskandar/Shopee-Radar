import { eq } from "drizzle-orm";
import ClientDashboard from "@/components/ClientDashboard";
import { config } from "@/lib/config";
import { daysUntil, requirePage } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { userSettings } from "@/lib/server/schema";
import type { Criteria } from "@/lib/shopee";

export default async function Page() {
  const user = await requirePage("active");
  const db = await getDb();
  const [s] = await db.select().from(userSettings).where(eq(userSettings.userId, user.id)).limit(1);
  const daysLeft =
    user.role === "customer" ? daysUntil(user.activeUntil) : null;
  return (
    <ClientDashboard
      role={user.role}
      initialCriteria={(s?.criteria as Partial<Criteria>) ?? null}
      exportLimit={Math.max(0, config.customerExportLimit)}
      daysLeft={daysLeft}
      appName={config.appName}
    />
  );
}
