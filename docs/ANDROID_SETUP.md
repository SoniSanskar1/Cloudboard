# Android setup

1. Open the production CloudBoard URL in Chrome and sign in.
2. Open Chrome's menu and tap **Add to Home screen → Install**.
3. Launch CloudBoard from the new icon; it runs in standalone PWA mode.
4. To copy an item, tap its **Copy** button. Chrome requires this user gesture and may request clipboard permission.
5. If direct clipboard access is blocked, open the item, select its text, and use Android's normal **Copy** action. For images, open/download the image content and use Android share/copy controls.

Background clipboard reading is intentionally not attempted. Upload images through the dedicated user-triggered image action/API; keep images under 3 MiB.
