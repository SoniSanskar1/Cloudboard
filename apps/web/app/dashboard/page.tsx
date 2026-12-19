import { redirect } from "next/navigation";
import { and, desc, eq, ne } from "drizzle-orm";
import { devices, getDb } from "@cloudboard/db";
import { sessionUserId } from "../../lib/auth";
import { history } from "../../lib/clipboard";
import { DashboardClient } from "../ui/dashboard-client";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const userId = await sessionUserId();
  if (!userId) redirect("/login");
  const [items, deviceRows] = await Promise.all([
    history(userId, 30),
    getDb().select({
      id: devices.id, name: devices.name, platform: devices.platform,
      revokedAt: devices.revokedAt,
    }).from(devices).where(and(eq(devices.userId, userId), ne(devices.platform, "WEB")))
      .orderBy(desc(devices.lastSeenAt)),
  ]);
  return <DashboardClient
    initialItems={items.map(item => ({
      ...item, createdAt: item.createdAt.toISOString(), expiresAt: item.expiresAt.toISOString(),
    }))}
    devices={deviceRows.map(device => ({
      ...device, revokedAt: device.revokedAt?.toISOString() ?? null,
    }))}
  />;
}
