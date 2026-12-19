# CloudBoard

CloudBoard is a private cross-device clipboard for Windows, macOS, native Android, iPhone Shortcuts, and the web. It synchronizes text, links, and images through a Next.js application on Vercel with Turso as its database and blob store.

```mermaid
flowchart TB
  W[Windows and macOS Electron] -->|HTTPS + device token| V[Next.js APIs on Vercel]
  I[iPhone Shortcuts] -->|HTTPS + device token| V
  A[Native Android] -->|HTTPS + device token| V
  D[Web dashboard and PWA] -->|HTTPS + account session| V
  V -->|Drizzle / libSQL| T[(Turso)]
```

Payloads are encrypted with AES-256-GCM before storage. This is application-layer encryption, not zero-knowledge E2E encryption: the Vercel application holds the decryption key. Text/URLs expire after 24 hours and images after 2 hours. Images are limited to 3 MiB.

## Clients

- The web dashboard and installable PWA can send text, links, and PNG or JPEG images. Search recent history by preview or device, copy the full original text, download images, and manage paired devices.
- The [native Android app](docs/ANDROID_SETUP.md) can send clipboard text or share text and images from other apps. Incoming sync uses notifications, and recent history lets you copy or save a specific item.
- The [Windows](docs/WINDOWS_SETUP.md) and [macOS](docs/MACOS_SETUP.md) Electron clients sync clipboard changes and provide controls from the tray.
- [iPhone Shortcuts](docs/IPHONE_SETUP.md) provides manually triggered Pair, Send, Get Latest, and History workflows. The setup guide contains the actions for each shortcut.

Find the published Windows installer and Android APKs on [GitHub Releases](https://github.com/SoniSanskar1/Cloudboard/releases). The macOS installers are built by GitHub Actions.

## Local development

1. Install Node.js 24 and pnpm 11.
2. Copy `.env.example` to `apps/web/.env.local`, generate secrets as described in `docs/START_HERE.md`, and keep the local `file:` database URL.
3. Run `pnpm install`, `pnpm db:migrate`, and `pnpm dev`.
4. In another terminal run `pnpm dev:desktop`.

See [START_HERE](docs/START_HERE.md), [architecture](docs/ARCHITECTURE.md), [security](docs/SECURITY.md), [Windows](docs/WINDOWS_SETUP.md), [macOS](docs/MACOS_SETUP.md), [iPhone](docs/IPHONE_SETUP.md), and [Android](docs/ANDROID_SETUP.md).

## Known limitations

- iOS V1 uses user-run Shortcuts; iOS does not allow background clipboard monitoring.
- Android browser clipboard operations require a user gesture and permission.
- The desktop client polls every 2–30 seconds depending on recent activity. The Android foreground sync service polls every five seconds.
- The lightweight serverless login limiter is per function instance; device pairing and high-entropy passwords provide the primary practical protection for this personal-use V1.
