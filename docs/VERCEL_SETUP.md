# Vercel setup

1. Push this repository to a private GitHub repository.
2. In Vercel choose **Add New → Project**, import it, and set **Root Directory** to `apps/web`.
3. Framework preset: Next.js. Install command: `cd ../.. && pnpm install --frozen-lockfile`. Build command: `cd ../.. && pnpm --filter @cloudboard/web build`. Output uses the Next.js default.
4. Add all values from `.env.example` for Production, Preview, and Development as appropriate. Set `NEXT_PUBLIC_APP_URL` to the final `https://…vercel.app` URL. Secrets must not use `NEXT_PUBLIC_`.
5. Apply the Turso migration locally with production Turso credentials before the first deployment.
6. Deploy, then open `/api/v1/health`. Register, sign in, generate a pairing code, and pair a device.
7. `apps/web/vercel.json` schedules `/api/internal/cleanup` daily at 03:00 UTC. Vercel automatically sends `Authorization: Bearer <CRON_SECRET>` when `CRON_SECRET` is configured.
8. After changing environment values, redeploy from the Vercel Deployments page.

The production architecture remains exactly Vercel + Turso.
