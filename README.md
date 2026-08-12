# CloudBoard

CloudBoard is a private cross-device clipboard for Windows, iPhone Shortcuts, Android/PWA, and the web. It synchronizes text, URLs, and images through a single Next.js application on Vercel with Turso as its only database and blob store.

```mermaid
flowchart TB
  W[Windows Electron] -->|HTTPS + device token| V[Next.js APIs on Vercel]
  I[iPhone Shortcuts] -->|HTTPS + device token| V
  A[Android PWA] --> V
  D[Web dashboard] --> V
  V -->|Drizzle / libSQL| T[(Turso)]
```

Payloads are encrypted with AES-256-GCM before storage. This is application-layer encryption, not zero-knowledge E2E encryption: the Vercel application holds the decryption key. Text/URLs expire after 24 hours and images after 2 hours. Images are limited to 3 MiB.

## Local development

1. Install Node.js 24 and pnpm 11.
2. Copy `.env.example` to `apps/web/.env.local`, generate secrets as described in `docs/START_HERE.md`, and keep the local `file:` database URL.
3. Run `pnpm install`, `pnpm db:migrate`, and `pnpm dev`.
4. In another terminal run `pnpm dev:desktop`.

See [START_HERE](docs/START_HERE.md), [architecture](docs/ARCHITECTURE.md), [security](docs/SECURITY.md), [Windows](docs/WINDOWS_SETUP.md), [macOS](docs/MACOS_SETUP.md), [iPhone](docs/IPHONE_SETUP.md), and [Android](docs/ANDROID_SETUP.md).

## Known limitations

- iOS V1 uses user-run Shortcuts; iOS does not allow background clipboard monitoring.
- Android browser clipboard operations require a user gesture and permission.
- Adaptive polling (3–60 seconds) is used instead of permanent WebSockets to fit Vercel Hobby constraints.
- The lightweight serverless login limiter is per function instance; device pairing and high-entropy passwords provide the primary practical protection for this personal-use V1.
