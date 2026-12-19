import { and, eq } from "drizzle-orm";
import { clipboardItems, getDb } from "@cloudboard/db";
import { encryptPayload, sha256 } from "@cloudboard/crypto";
import { expiresAtFor, MAX_IMAGE_BYTES } from "@cloudboard/shared";
import { authenticateDevice, browserClipboardDevice, sessionUserId } from "@/lib/auth";
import { fail, ok, sameOrigin } from "@/lib/http";

export async function POST(request: Request) {
  const bearer = request.headers.has("authorization");
  if (!bearer && !sameOrigin(request)) return fail(403, "INVALID_ORIGIN", "Invalid request origin");
  const device = bearer ? await authenticateDevice(request) : null;
  const userId = bearer ? device?.userId : await sessionUserId();
  if (!userId) return fail(401, "UNAUTHORIZED", "Sign in or pair a device first");

  const mimeType = request.headers.get("content-type") ?? "";
  if (!["image/png", "image/jpeg"].includes(mimeType)) {
    return fail(415, "UNSUPPORTED_MEDIA_TYPE", "Only PNG and JPEG are supported");
  }
  const tooLarge = () => fail(413, "PAYLOAD_TOO_LARGE", "Images must be 3 MiB or smaller");
  if (Number(request.headers.get("content-length")) > MAX_IMAGE_BYTES) return tooLarge();
  const bytes = Buffer.from(await request.arrayBuffer());
  if (!bytes.length || bytes.length > MAX_IMAGE_BYTES) return tooLarge();

  const { id: sourceDeviceId } = device ?? await browserClipboardDevice(userId);
  const idempotencyKey = request.headers.get("idempotency-key") ?? undefined;
  const db = getDb();
  const now = new Date();
  const id = crypto.randomUUID();
  const [created] = await db.insert(clipboardItems).values({
    id, userId, sourceDeviceId, contentType: "IMAGE", mimeType,
    encryptedPayload: encryptPayload(bytes),
    contentHash: sha256(bytes),
    idempotencyKey,
    sizeBytes: bytes.length,
    createdAt: now,
    expiresAt: expiresAtFor("IMAGE", now),
  }).onConflictDoNothing({ target: [clipboardItems.sourceDeviceId, clipboardItems.idempotencyKey] })
    .returning({ id: clipboardItems.id });
  if (!created && idempotencyKey !== undefined) {
    const [existing] = await db.select({ id: clipboardItems.id }).from(clipboardItems).where(and(
      eq(clipboardItems.sourceDeviceId, sourceDeviceId),
      eq(clipboardItems.idempotencyKey, idempotencyKey),
    )).limit(1);
    return existing ? ok(existing) : fail(409, "UPLOAD_CONFLICT", "Send this image again");
  }
  return ok({ id, createdAt: now }, 201);
}
