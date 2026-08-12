# Turso setup

1. Create an account at turso.tech.
2. Install the CLI in PowerShell: `irm https://get.tur.so/install.ps1 | iex` (or use Turso's current official Windows instructions), then `turso auth login`.
3. Run `turso db create cloudboard`.
4. Copy the URL from `turso db show cloudboard --url`.
5. Create a token with `turso db tokens create cloudboard`.
6. Set `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` in `apps/web/.env.local` and Vercel. Never prefix either with `NEXT_PUBLIC_`.
7. From the repository root run `pnpm install` then `pnpm db:migrate`.
8. Verify locally with `pnpm dev` and `Invoke-RestMethod http://localhost:3000/api/v1/health`.
9. Inspect production with `turso db shell cloudboard`, then `.tables` and `SELECT id, content_type, size_bytes, expires_at FROM clipboard_items;`. Payloads should be BLOBs/ciphertext.
10. Apply future generated migrations with `pnpm db:generate`, review SQL under `packages/db/migrations`, back up the database, then run `pnpm db:migrate` using production credentials.
