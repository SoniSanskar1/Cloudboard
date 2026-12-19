import { decryptPayload } from "@cloudboard/crypto";
import { clipboardUserId } from "@/lib/auth";
import { activeItem } from "@/lib/clipboard";
import { fail } from "@/lib/http";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await clipboardUserId(request);
  if (!userId) return fail(401, "UNAUTHORIZED", "Sign in or pair a device first");
  const item = await activeItem(userId, (await params).id);
  if (!item) return fail(404, "NOT_FOUND", "Clipboard item not found or expired");
  const content = new Uint8Array(decryptPayload(item.encryptedPayload));
  return new Response(content, { headers: {
    "Content-Type": item.mimeType,
    "Content-Length": String(content.byteLength),
    "Cache-Control": "private, no-store, max-age=0",
    "X-Content-Type-Options": "nosniff",
  } });
}
