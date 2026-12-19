import { and, desc, eq, gt, ne, sql } from "drizzle-orm"; import { clipboardItems, devices, getDb } from "@cloudboard/db"; import { decryptPayload } from "@cloudboard/crypto";
// Use SQLite's insertion order for copies recorded in the same millisecond.
const newestFirst = [desc(clipboardItems.createdAt), desc(sql`${clipboardItems}.rowid`)] as const;
export async function activeItem(userId:string,id:string){const [item]=await getDb().select().from(clipboardItems).where(and(eq(clipboardItems.id,id),eq(clipboardItems.userId,userId),gt(clipboardItems.expiresAt,new Date()))).limit(1);return item??null}
export async function history(userId: string, limit = 30) {
  const rows = await getDb().select({
    id: clipboardItems.id,
    contentType: clipboardItems.contentType,
    mimeType: clipboardItems.mimeType,
    sizeBytes: clipboardItems.sizeBytes,
    createdAt: clipboardItems.createdAt,
    expiresAt: clipboardItems.expiresAt,
    sourceDeviceId: clipboardItems.sourceDeviceId,
    sourceDevice: devices.name,
    previewPayload: sql`case when ${clipboardItems.contentType} = 'IMAGE' then x'' else ${clipboardItems.encryptedPayload} end`
      .mapWith(clipboardItems.encryptedPayload),
  }).from(clipboardItems).innerJoin(devices, eq(devices.id, clipboardItems.sourceDeviceId))
    .where(and(eq(clipboardItems.userId, userId), gt(clipboardItems.expiresAt, new Date())))
    .orderBy(...newestFirst).limit(Math.min(limit, 100));

  return rows.map(({ previewPayload, ...item }) => ({
    ...item,
    preview: item.contentType === "IMAGE" ? "Image" : decryptPayload(previewPayload).toString("utf8").slice(0, 120),
  }));
}
export async function latest(userId:string,excludeDeviceId?:string){const conditions=[eq(clipboardItems.userId,userId),gt(clipboardItems.expiresAt,new Date())];if(excludeDeviceId)conditions.push(ne(clipboardItems.sourceDeviceId,excludeDeviceId));const [item]=await getDb().select().from(clipboardItems).where(and(...conditions)).orderBy(...newestFirst).limit(1);return item??null}
let lastCleanup=0;export function opportunisticCleanup(){if(Date.now()-lastCleanup<15*60_000)return;lastCleanup=Date.now();void getDb().delete(clipboardItems).where(sql`${clipboardItems.expiresAt} <= ${new Date()}`).catch(()=>undefined)}
