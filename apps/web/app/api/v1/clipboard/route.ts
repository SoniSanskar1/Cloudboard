import { and, eq } from "drizzle-orm";
import { clipboardItems, getDb } from "@cloudboard/db";
import { encryptPayload, sha256 } from "@cloudboard/crypto";
import { clipboardCreateSchema, expiresAtFor, isSafePayload } from "@cloudboard/shared";
import { authenticateDevice, browserClipboardDevice, clipboardUserId, sessionUserId } from "@/lib/auth";
import { history, opportunisticCleanup } from "@/lib/clipboard";
import { fail, ok, parseJson, sameOrigin } from "@/lib/http";

export async function GET(request: Request) {
  const userId = await clipboardUserId(request);
  if (!userId) return fail(401, "UNAUTHORIZED", "Sign in or pair a device first");
  const limit = Number(new URL(request.url).searchParams.get("limit") ?? 30);
  opportunisticCleanup();
  return ok(await history(userId, Number.isInteger(limit) && limit > 0 ? limit : 30));
}

export async function POST(request: Request) {
  const bearer = request.headers.has("authorization");
  if (!bearer && !sameOrigin(request)) return fail(403, "INVALID_ORIGIN", "Invalid request origin");
  const device = bearer ? await authenticateDevice(request) : null;
  const userId = bearer ? device?.userId : await sessionUserId();
  if (!userId) return fail(401, "UNAUTHORIZED", "Sign in or pair a device first");

  const parsed = clipboardCreateSchema.safeParse(await parseJson(request));
  if (!parsed.success) return fail(400, "VALIDATION_ERROR", "Invalid clipboard payload");
  const { contentType, mimeType, content, idempotencyKey } = parsed.data;
  const bytes = Buffer.from(content, "utf8");
  if (!isSafePayload(contentType, bytes.length)) {
    return fail(413, "PAYLOAD_TOO_LARGE", "Text and links must be 512 KiB or smaller");
  }
  const { id: sourceDeviceId } = device ?? await browserClipboardDevice(userId);
  const db = getDb();
  const now = new Date();
  const id = crypto.randomUUID();
  const [created] = await db.insert(clipboardItems).values({
    id, userId, sourceDeviceId, contentType, mimeType,
    encryptedPayload: encryptPayload(bytes),
    contentHash: sha256(bytes),
    idempotencyKey,
    sizeBytes: bytes.length,
    createdAt: now,
    expiresAt: expiresAtFor(contentType, now),
  }).onConflictDoNothing({ target: [clipboardItems.sourceDeviceId, clipboardItems.idempotencyKey] })
    .returning({ id: clipboardItems.id });
  if (!created && idempotencyKey) {
    const [existing] = await db.select({ id: clipboardItems.id }).from(clipboardItems).where(and(
      eq(clipboardItems.sourceDeviceId, sourceDeviceId),
      eq(clipboardItems.idempotencyKey, idempotencyKey),
    )).limit(1);
    return existing ? ok(existing) : fail(409, "UPLOAD_CONFLICT", "Send this item again");
  }
  opportunisticCleanup();
  return ok({ id, createdAt: now }, 201);
}
