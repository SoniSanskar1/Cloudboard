# CloudBoard for Android

The native Android app supports Android 8.0 and newer, including Samsung Galaxy phones.

## Install and pair

1. Download `CloudBoard-Android-0.1.0.apk` from the GitHub Release.
2. Open the APK. If Android blocks it, allow **Install unknown apps** for the browser or file manager you used.
3. Generate a six-digit pairing code in the CloudBoard web dashboard.
4. Open the Android app, enter the server URL, pairing code, and device name, then tap **Pair device**.
5. Allow notifications and tap **Start automatic notifications**.
6. On Samsung, open **Settings > Apps > CloudBoard > Battery** and choose **Unrestricted**.

The device token is encrypted with Android Keystore and remains valid until the device is unpaired/revoked or the server database/secrets are reset.

## Send from Android

- Copied text: open CloudBoard and tap **Paste and Send**.
- Selected text: tap **Share > CloudBoard**.
- Gallery, screenshot, or file image: tap **Share > CloudBoard**. Images are converted to JPEG and compressed below 3 MiB.

## Receive on Android

The foreground sync service checks every 15 seconds. Android requires its persistent **CloudBoard sync is active** notification.

- Text/URL: tap the new-item notification. CloudBoard fetches it and places it on the Android clipboard.
- Image: tap the notification. CloudBoard saves it under **Pictures/CloudBoard**.
- You can also open the app and tap **Get Latest**.

Android does not permit an arbitrary background app to silently replace the clipboard. The one-tap notification prevents CloudBoard from overwriting locally copied content without your knowledge.

## Build

Set `ANDROID_HOME` to an Android SDK containing API 35, then run `gradlew assembleRelease` from `apps/android`.

The initial release is test-signed. Before Play Store or broad production distribution, create a protected release keystore and configure production signing. Never commit keystores or passwords.
