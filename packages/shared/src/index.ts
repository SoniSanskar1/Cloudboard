import { z } from "zod";
export const CONTENT_TYPES = ["TEXT", "URL", "IMAGE"] as const;
export type ClipboardContentType = (typeof CONTENT_TYPES)[number];
export const DEVICE_PLATFORMS = ["WINDOWS", "MACOS", "IOS_SHORTCUT", "ANDROID_PWA", "ANDROID_NATIVE", "WEB"] as const;
export type DevicePlatform = (typeof DEVICE_PLATFORMS)[number];
export const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
export const MAX_TEXT_BYTES = 512 * 1024;
export const RETENTION_MS: Record<ClipboardContentType, number> = { TEXT: 86_400_000, URL: 86_400_000, IMAGE: 7_200_000 };
export const credentialsSchema = z.object({ email: z.string().email().max(254).transform(v => v.trim().toLowerCase()), password: z.string().min(12).max(128) });
export const pairingCodeRequestSchema = z.object({ platform: z.enum(DEVICE_PLATFORMS).exclude(["WEB"]).default("IOS_SHORTCUT") });
export const pairDeviceSchema = z.object({ pairingCode: z.string().regex(/^\d{6}$/), deviceName: z.string().trim().min(1).max(80), platform: z.enum(DEVICE_PLATFORMS).exclude(["WEB"]) });
export const clipboardCreateSchema = z.discriminatedUnion("contentType", [z.object({ contentType: z.literal("TEXT"), mimeType: z.literal("text/plain").default("text/plain"), content: z.string().min(1), idempotencyKey: z.string().min(8).max(128).optional() }), z.object({ contentType: z.literal("URL"), mimeType: z.literal("text/uri-list").default("text/uri-list"), content: z.url(), idempotencyKey: z.string().min(8).max(128).optional() })]);
export type ClipboardCreateInput = z.infer<typeof clipboardCreateSchema>;
export type ApiError = { code: string; message: string };
export type ApiResponse<T> = { data: T; error: null } | { data: null; error: ApiError };
export function expiresAtFor(type: ClipboardContentType, now = new Date()): Date { return new Date(now.getTime() + RETENTION_MS[type]); }
export function isSafePayload(type: ClipboardContentType, bytes: number): boolean { return bytes > 0 && bytes <= (type === "IMAGE" ? MAX_IMAGE_BYTES : MAX_TEXT_BYTES); }
