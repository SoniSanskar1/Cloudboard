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

- Copied text or image: CloudBoard syncs the latest clipboard item when it gains focus, and syncs changes while it stays focused. Use **Paste and send** to resend the current item.
- A new copy of the same text or image appears as a new event in **Recent history**. The list refreshes after a send completes.
- Selected text: tap **Share > CloudBoard**.
- Gallery, screenshot, or file image: tap **Share > CloudBoard**. Images are converted to JPEG and compressed below 3 MiB.

## Receive on Android

The foreground sync service checks every five seconds. Android requires a persistent notification while incoming sync is active.

Expand the **CloudBoard sync is active** notification to use **Send clipboard** or **Get latest**. Sending opens CloudBoard so Android allows it to read the clipboard. Get latest checks immediately. CloudBoard posts a confirmation after sending or receiving an item.

- Text or link: CloudBoard tries to copy incoming content automatically. Tap its notification to retry that exact item. If Android blocks clipboard access, open CloudBoard from the notification.
- Image: incoming sync copies it to the Android clipboard for pasting into apps that support image paste. Tap the notification to copy that same image again.
- **Get latest** copies the latest item. In **Recent history**, choose **Copy image** or **Save image**. Saving writes to **Pictures/CloudBoard** on Android 10 and later and opens the system save picker on Android 8 and 9.

Android 10 and later restrict clipboard reading to the focused app or default keyboard. After copying in another app, return to CloudBoard to sync it, or use **Share → CloudBoard** to send it directly. Android 15 can stop long-running incoming sync after its foreground-service time limit. Open CloudBoard and use **Start incoming sync** to resume.

## Build

Set `ANDROID_HOME` to an Android SDK containing API 35, then run `gradlew assembleDebug` from `apps/android` for a test APK.

To build an upgrade for existing installs, set `CLOUDBOARD_ANDROID_SIGNING_PROPERTIES` to the signing properties for the existing CloudBoard release key and run `gradlew assembleRelease`. Keep the keystore and signing properties outside Git.
