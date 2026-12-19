# CloudBoard for Android

The native Android app supports Android 8.0 and newer, including Samsung Galaxy phones.

## Install and pair

1. Download the latest CloudBoard Android APK from [GitHub Releases](https://github.com/SoniSanskar1/Cloudboard/releases).
2. Open the APK. If Android blocks it, allow **Install unknown apps** for the browser or file manager you used.
3. Generate a six-digit pairing code in the CloudBoard web dashboard.
4. Open the Android app, enter the server URL, pairing code, and device name, then tap **Pair device**.
5. Allow notifications. Use the **Incoming sync** card to start or stop automatic updates.
6. On Samsung, open **Settings > Apps > CloudBoard > Battery** and choose **Unrestricted**.

The device token is encrypted with Android Keystore and remains valid until the device is unpaired/revoked or the server database/secrets are reset.

## Send from Android

- Copied text: open CloudBoard and tap **Paste and send**. New text copied while CloudBoard has focus also syncs automatically.
- Selected text: tap **Share > CloudBoard**.
- Gallery, screenshot, or file image: tap **Share > CloudBoard**. Images are converted to JPEG and compressed below 3 MiB.

## Receive on Android

The foreground sync service checks every five seconds. Android requires a persistent notification while incoming sync is active.

- Text or link: CloudBoard tries to copy incoming content automatically. Tap its notification to retry that exact item. If Android blocks clipboard access, open CloudBoard from the notification.
- Image: tap the notification to save the exact image under **Pictures/CloudBoard** on Android 10 and later. Android 8 and 9 open the system save picker.
- Open CloudBoard and tap **Get latest**, or tap **Refresh history** to choose a particular item.

Android 10 and later restrict reading the clipboard when CloudBoard lacks focus. Use **Share → CloudBoard** to send from other apps. Android 15 can stop long-running incoming sync after its foreground-service time limit. Open CloudBoard and use **Start incoming sync** to resume.

## Build

Set `ANDROID_HOME` to an Android SDK containing API 35, then run `gradlew assembleDebug` from `apps/android` for a test APK.

To build an upgrade for existing installs, set `CLOUDBOARD_ANDROID_SIGNING_PROPERTIES` to the signing properties for the existing CloudBoard release key and run `gradlew assembleRelease`. Keep the keystore and signing properties outside Git.
