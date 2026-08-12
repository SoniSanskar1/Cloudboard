# Architecture

The pnpm workspace contains `apps/web` (Next.js App Router, APIs, dashboard and PWA), `apps/desktop` (Electron/Vite/React), `packages/shared` (Zod contracts and limits), `packages/db` (Drizzle schema/migrations), and `packages/crypto` (AES-GCM and hashing).

Clipboard events are immutable and ordered by server creation time then ID. Every read checks `expires_at > now`; cleanup is storage reclamation, not the security boundary. Normal traffic triggers cleanup at most once per warm function instance per 15 minutes, and Vercel invokes the protected cleanup route daily.

Desktop clipboard detection is local one-second polling. Cloud discovery uses adaptive 3, 10, 30, then 60-second intervals. A content hash plus the last applied remote item ID prevents bounce loops. Failed transfers remain non-blocking; the current implementation retries naturally on later clipboard/poll activity rather than persisting sensitive plaintext to disk.
