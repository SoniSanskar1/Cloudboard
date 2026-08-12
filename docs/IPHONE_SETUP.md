# iPhone Shortcuts setup

No custom keyboard or iCloud file is required. First sign in to the CloudBoard web dashboard, tap **Generate pairing code**, and keep the page open. Pairing codes last five minutes.

## Pair once and obtain the device token

1. Open **Shortcuts**, tap **+**, tap the title, and rename it `CloudBoard - Pair`.
2. Add **Text**; enter your production base URL, for example `https://cloudboard.example.com`. Rename its magic variable `Base URL`.
3. Add **Ask for Input**, prompt `Six-digit pairing code`, input type **Number**. Rename the result `Pairing Code`.
4. Add **Get Contents of URL**. URL: select `Base URL`, then append `/api/v1/devices/pair`. Method: **POST**. Request Body: **JSON**.
5. Add JSON fields: `pairingCode` = the `Pairing Code` variable (use **Text** so leading zeroes survive), `deviceName` = `Prince's iPhone`, and `platform` = `IOS_SHORTCUT`. The action automatically sends `Content-Type: application/json`.
6. Add **Get Dictionary from Input** using the response. Add **Get Dictionary Value** for key `data`; then another **Get Dictionary Value** for key `deviceToken`.
7. Add **Copy to Clipboard** with the token and **Show Alert**: `Copy this token into each CloudBoard shortcut's Device Token text action, then clear the clipboard.` Run once. Treat the token like a password. Delete the Pair shortcut after configuring the three shortcuts.

Shortcuts does not provide a reliable secret vault for arbitrary headers without extra services. V1 stores the token in a **Text** action inside each private shortcut. Do not share/export those shortcuts with the token included.

## Shortcut A — CloudBoard - Send

1. Tap **+**, rename to `CloudBoard - Send`, and add two **Text** actions: production base URL and device token. Rename them `Base URL` and `Device Token`.
2. Add **Get Clipboard**. Add **Get Type of Clipboard**. Add **If** where Type **contains** `Image`.
3. Inside the image branch add **Resize Image**; set width to `2000`, height **Auto**. Add **Convert Image** → JPEG, quality **Medium**, preserve metadata off.
4. Add **Get Contents of URL**. URL: `Base URL` + `/api/v1/clipboard/image`; method **POST**; request body **File** using Converted Image. Add header `Authorization` = `Bearer ` followed immediately by `Device Token`. Add header `Content-Type` = `image/jpeg`.
5. In **Otherwise**, add **Get Text from Clipboard**. Add another **If**: Clipboard **begins with** `http://` or `https://` (use an **Any** condition).
6. URL branch: add **Dictionary** with `contentType`=`URL`, `mimeType`=`text/uri-list`, `content`=Clipboard. Text branch: the same with `contentType`=`TEXT`, `mimeType`=`text/plain`.
7. After each dictionary add **Get Contents of URL** to `Base URL` + `/api/v1/clipboard`; method **POST**; request body **JSON** = Dictionary; header `Authorization` = `Bearer ` + `Device Token`.
8. Add **If** response has value for `error`; show `CloudBoard send failed` plus the error message. Otherwise **Show Notification** `Sent to CloudBoard`.
9. Test once with plain text, a Safari URL, and a screenshot. If an image receives HTTP 413, lower Resize Image width to 1600 or JPEG quality to Low.

## Shortcut B — CloudBoard - Get Latest

1. Create `CloudBoard - Get Latest`, then add `Base URL` and `Device Token` Text actions as above.
2. Add **Get Contents of URL**: `Base URL` + `/api/v1/clipboard/latest`; method **GET**; header `Authorization` = `Bearer ` + token.
3. **Get Dictionary from Input**, get key `data`, then get `contentType`, `id`, and `content` from that dictionary.
4. **If** contentType is `IMAGE`: Get Contents of URL at `Base URL` + `/api/v1/clipboard/` + id + `/content`; GET; same Authorization header. Add **Get Images from Input**, then **Copy to Clipboard**.
5. **Otherwise**, add **Copy to Clipboard** using the `content` value.
6. Add **Show Notification** `CloudBoard clipboard updated`. Test by copying text/screenshot on Windows, waiting briefly, running the shortcut, then pasting into Notes.

## Shortcut C — CloudBoard - History

1. Create `CloudBoard - History` and add the URL/token Text actions.
2. Add **Get Contents of URL**: `Base URL` + `/api/v1/clipboard?limit=30`; GET; Authorization bearer header.
3. Get dictionary key `data`. Add **Choose from List** using that list; prompt `Choose a CloudBoard item`. In the list display, Shortcuts will use dictionary values—choose `preview` when prompted.
4. Get `id` from Chosen Item. GET `Base URL` + `/api/v1/clipboard/` + id, with the bearer header. Read `data.contentType`.
5. If IMAGE, GET `/api/v1/clipboard/<id>/content`, convert input to Image, and Copy to Clipboard. Otherwise get `data.content` and Copy to Clipboard.
6. Show notification `CloudBoard clipboard updated`. Test selections for text, URL, and image.

Launch shortcuts from a Home Screen shortcut widget, Siri (`Hey Siri, CloudBoard Get Latest`), the Action Button on supported phones, Control Center on supported iOS versions, or **Settings → Accessibility → Touch → Back Tap**. Each run is user-triggered by iOS design.
