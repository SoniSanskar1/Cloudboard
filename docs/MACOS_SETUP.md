# CloudBoard for macOS

CloudBoard uses the same encrypted account, pairing flow, and clipboard history on Windows and macOS. Separate installers are built for Apple Silicon and Intel Macs.

## Download the installer

1. Open the repository's **Actions** page on GitHub.
2. Select **Build macOS app**, then open the latest successful run.
3. Download the correct artifact:
   - `CloudBoard-macOS-arm64` for Apple Silicon (M1, M2, M3, M4, or newer).
   - `CloudBoard-macOS-x64` for an Intel Mac.
4. Extract the downloaded artifact and open the `.dmg` file.
5. Drag **CloudBoard** into **Applications**, then launch it.

## First launch of the unsigned test build

The current CI build is intentionally unsigned because an Apple Developer signing certificate has not been configured. macOS may block its first launch.

1. Try to open CloudBoard once.
2. Open **System Settings > Privacy & Security**.
3. Find the message about CloudBoard and choose **Open Anyway**.
4. Confirm **Open**.

Only install an unsigned build obtained from this repository. For public distribution, configure Developer ID signing and Apple notarization so users do not need this override.

## Connect the Mac

1. Open the deployed CloudBoard dashboard and create a six-digit pairing code.
2. Open CloudBoard on the Mac and enter the server URL and pairing code.
3. Copy text, a URL, or an image on the Mac. CloudBoard uploads it in the background.
4. Use **CloudBoard Get Latest** on the iPhone, or another connected desktop, to retrieve it.

The device token stored by the app does not have a routine expiry. It remains valid until the device is revoked in the dashboard, the account is reset, or the server secrets/database are replaced.

## Build locally on a Mac

Install Node.js 24 and pnpm 11, then run:

```bash
pnpm install --frozen-lockfile
pnpm --filter @cloudboard/desktop build:mac
```

The `.dmg` and `.zip` files are written to `apps/desktop/release`.

## Production signing

Before distributing CloudBoard broadly, enroll in the Apple Developer Program and add the following encrypted GitHub Actions secrets:

- `CSC_LINK`: exported Developer ID Application certificate (`.p12`) encoded for CI.
- `CSC_KEY_PASSWORD`: password used when exporting that certificate.
- `APPLE_ID`: Apple developer account email.
- `APPLE_APP_SPECIFIC_PASSWORD`: app-specific password for notarization.
- `APPLE_TEAM_ID`: Apple Developer team identifier.

The workflow and package configuration must then be switched from unsigned packaging to signing and notarization. Never commit certificates or passwords to Git.
