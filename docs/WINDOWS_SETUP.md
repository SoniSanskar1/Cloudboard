# Windows setup

Development: configure and start the web API (`pnpm dev`), then run `pnpm dev:desktop`. Generate a device pairing code in the dashboard, enter the API URL, PC name, and code in the desktop window.

Production: run `pnpm --filter @cloudboard/desktop build`. The NSIS installer is written to `apps/desktop/release/CloudBoard Setup <version>.exe`. Run it, select an install directory, launch CloudBoard, and pair it against the production HTTPS URL. Closing the window minimizes it to the system tray. The tray controls immediate send/get, pause, sync, open, and quit.

To uninstall, quit CloudBoard from the tray, then use Windows **Settings → Apps → Installed apps → CloudBoard → Uninstall**. Revoking the PC in the web dashboard invalidates it immediately.
