import { cookies } from "next/headers"; import { and, eq, gt, isNull, lt } from "drizzle-orm"; import { devices, getDb, sessions } from "@cloudboard/db"; import { randomToken, sha256 } from "@cloudboard/crypto";
export const SESSION_COOKIE="cloudboard_session";
export async function createSession(userId:string){const token=randomToken();const now=new Date();await getDb().insert(sessions).values({id:crypto.randomUUID(),userId,tokenHash:sha256(token),createdAt:now,expiresAt:new Date(now.getTime()+30*86_400_000)});(await cookies()).set(SESSION_COOKIE,token,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:30*86400});}
export async function sessionUserId(){const token=(await cookies()).get(SESSION_COOKIE)?.value;if(!token)return null;const [session]=await getDb().select({userId:sessions.userId}).from(sessions).where(and(eq(sessions.tokenHash,sha256(token)),gt(sessions.expiresAt,new Date()))).limit(1);return session?.userId??null;}
export async function clearSession(){const token=(await cookies()).get(SESSION_COOKIE)?.value;if(token)await getDb().delete(sessions).where(eq(sessions.tokenHash,sha256(token)));(await cookies()).delete(SESSION_COOKIE);}
export async function authenticateDevice(request: Request) {
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return null;
  const db = getDb();
  const [device] = await db.select().from(devices).where(and(
    eq(devices.tokenHash, sha256(authorization.slice(7))), isNull(devices.revokedAt),
  )).limit(1);
  if (!device) return null;
  const now = new Date();
  const stale = new Date(now.getTime() - 60_000);
  if (device.lastSeenAt < stale) {
    await db.update(devices).set({ lastSeenAt: now }).where(and(
      eq(devices.id, device.id), lt(devices.lastSeenAt, stale), isNull(devices.revokedAt),
    ));
  }
  return device;
}

export async function clipboardUserId(request: Request) {
  if (request.headers.has("authorization")) {
    return (await authenticateDevice(request))?.userId ?? null;
  }
  return sessionUserId();
}

export async function browserClipboardDevice(userId: string) {
  const id = `web:${userId}`;
  const now = new Date();
  // A browser uses its session cookie. This row attributes its clipboard items
  // without creating a reusable pairing token or changing the clipboard schema.
  await getDb().insert(devices).values({
    id,
    userId,
    name: "CloudBoard Web",
    platform: "WEB",
    tokenHash: sha256(randomToken()),
    createdAt: now,
    lastSeenAt: now,
  }).onConflictDoUpdate({ target: devices.id, set: { lastSeenAt: now } });
  return { id, userId };
}
