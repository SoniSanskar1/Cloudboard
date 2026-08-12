# Start here

## Step 1 — Create Turso database

Create a Turso account, install/login to the CLI, then run:

```powershell
turso db create cloudboard
turso db show cloudboard --url
turso db tokens create cloudboard
```

Save the URL and token privately.

## Step 2 — Configure environment variables

Generate secrets in PowerShell:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))" # AUTH_SECRET
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))" # DATA_ENCRYPTION_KEY (exactly 32 bytes)
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))" # CRON_SECRET
```

Copy `.env.example` to `apps/web/.env.local`; fill the Turso URL/token and generated values. Set `NEXT_PUBLIC_APP_URL=http://localhost:3000` locally.

## Step 3 — Deploy to Vercel

Push to a private Git repository. Import it in Vercel with root `apps/web`, use the commands in `VERCEL_SETUP.md`, add the same secrets, and set `NEXT_PUBLIC_APP_URL` to the production HTTPS URL.

## Step 4 — Create CloudBoard account

Open the deployed URL, choose **Create account**, and use a unique password of at least 12 characters.

## Step 5 — Install Windows application

Run the installer built at `apps/desktop/release/CloudBoard Setup 0.1.0.exe`.

## Step 6 — Pair Windows

In the web dashboard generate a pairing code. In the Windows app enter the deployed URL, PC name, and six digits within five minutes.

## Step 7 — Configure iPhone Shortcuts

Follow every action in `IPHONE_SETUP.md` for Pair, Send, Get Latest, and History.

## Step 8 — Pair iPhone

Run the Pair shortcut once, insert the returned token into the three operational shortcuts, clear the clipboard, and delete Pair.

## Step 9 — Install on Android

Open the deployed URL in Chrome, sign in, then **menu → Add to Home screen → Install**.

## Step 10 — Test synchronization

- Windows → iPhone text: copy on Windows, wait 3–10 seconds, run Get Latest, paste in Notes. If stale, choose **Get Latest** from the tray and verify both devices use the same account.
- iPhone → Windows text: copy on iPhone and run Send. If Windows is idle, wait up to 60 seconds or use tray **Get Latest**.
- Windows → iPhone screenshot: copy a screenshot, run Get Latest on iPhone, paste in Notes. HTTP 413 means the image could not be compressed under 3 MiB.
- iPhone → Windows image: copy/resize an image and run Send. Lower shortcut JPEG size/quality if it exceeds 3 MiB.
- Windows → Windows: pair both PCs, copy on A, and wait for adaptive polling on B. A repeated bounce indicates an old client; update both builds.
- Android → Windows: use the PWA's user-triggered copy/upload flow, then wait or use tray Get Latest.
- Windows → Android: open dashboard history and tap Copy. If Chrome denies clipboard access, select the preview text and use Android Copy.
