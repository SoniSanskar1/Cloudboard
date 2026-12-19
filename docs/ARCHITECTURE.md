# Architecture

The pnpm workspace contains `apps/web` (Next.js App Router, APIs, dashboard and PWA), `apps/desktop` (Electron/Vite/React), `packages/shared` (Zod contracts and limits), `packages/db` (Drizzle schema/migrations), and `packages/crypto` (AES-GCM and hashing).

Clipboard events are immutable and ordered by server creation time, with insertion order breaking ties within the same millisecond. Every read checks `expires_at > now`; cleanup is storage reclamation, not the security boundary. Normal traffic triggers cleanup at most once per warm function instance per 15 minutes, and Vercel invokes the protected cleanup route daily.

Desktop clipboard detection checks locally every second. Incoming polling uses adaptive intervals of 2, 4, 15, and 30 seconds. A local fingerprint prevents resending an unchanged or just-received clipboard. Every new copy event has its own upload ID. Desktop retries keep that ID and hold the pending item in memory.
