package com.cloudboard.android;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PersistableBundle;
import android.text.InputFilter;
import android.text.InputType;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.DateFormat;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.Date;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity {
    static final String ACTION_APPLY_ITEM = "com.cloudboard.android.APPLY_ITEM";
    static final String ACTION_GET_LATEST = "com.cloudboard.android.GET_LATEST";
    static final String ACTION_SEND_CLIPBOARD = "com.cloudboard.android.SEND_CLIPBOARD";
    static final String EXTRA_ITEM_ID = "itemId";
    private static final int NOTIFICATIONS = 1, SAVE_IMAGE = 2;
    private static final int INK = 0xff141d32, MUTED = 0xff536178, BRAND = 0xff294dce;
    private static final int BACKGROUND = 0xfff5f7fb, TINT = 0xffedf1ff, LINE = 0xffe0e5ee;
    private static final int ERROR = 0xffa7223b;

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable focusedUpload = this::sendFocusedClipboard;
    private final ClipboardManager.OnPrimaryClipChangedListener clipboardListener = () -> sendClipboard(true);
    private final Set<Long> queuedClipboardTimes = new HashSet<>();
    private final DateFormat historyTime = DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.MEDIUM);

    private SecureStore store;
    private ClipboardManager clipboard;
    private LinearLayout root;
    private LinearLayout historyList;
    private TextView status;
    private TextView syncStatus;
    private Button syncControl;
    private int queued;
    private String pendingImageId;
    private boolean pendingNotificationSend;
    private Runnable syncUpdate;

    @Override public void onCreate(Bundle savedState) {
        super.onCreate(savedState);
        store = new SecureStore(this);
        clipboard = getSystemService(ClipboardManager.class);
        if (savedState != null) {
            pendingImageId = savedState.getString("pendingImageId");
            pendingNotificationSend = savedState.getBoolean("pendingNotificationSend");
        }
        buildUi();
        if (!handleIntent(getIntent()) && store.paired()) refreshHistory();
    }

    @Override protected void onResume() {
        super.onResume();
        clipboard.addPrimaryClipChangedListener(clipboardListener);
        updateSyncUi();
    }

    @Override protected void onPause() {
        clipboard.removePrimaryClipChangedListener(clipboardListener);
        handler.removeCallbacks(focusedUpload);
        super.onPause();
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        scheduleClipboardUpload();
    }

    private void scheduleClipboardUpload() {
        handler.removeCallbacks(focusedUpload);
        if (hasWindowFocus()) handler.postDelayed(focusedUpload, 250);
    }

    private void sendFocusedClipboard() {
        if (!hasWindowFocus()) return;
        if (!pendingNotificationSend) {
            sendClipboard(true);
            return;
        }
        if (queued > 0) {
            scheduleClipboardUpload();
            return;
        }
        pendingNotificationSend = false;
        sendClipboard(false);
    }

    @Override protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        executor.shutdownNow();
        super.onDestroy();
    }

    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        state.putString("pendingImageId", pendingImageId);
        state.putBoolean("pendingNotificationSend", pendingNotificationSend);
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIntent(intent);
    }

    private void buildUi() {
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setBackgroundColor(BACKGROUND);
        scroll.setClipToPadding(false);
        scroll.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets padding = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(padding.left, padding.top, padding.right, padding.bottom);
            }
            return insets;
        });

        root = stack();
        root.setFocusableInTouchMode(true);
        root.setPadding(dp(20), dp(22), dp(20), dp(28));
        ScrollView.LayoutParams content = new ScrollView.LayoutParams(
            getResources().getConfiguration().screenWidthDp > 640 ? dp(600) : -1, -2, Gravity.TOP | Gravity.CENTER_HORIZONTAL);
        scroll.addView(root, content);

        LinearLayout brand = new LinearLayout(this);
        brand.setGravity(Gravity.CENTER_VERTICAL);
        TextView mark = text("CB", 14, Color.WHITE, true);
        mark.setGravity(Gravity.CENTER);
        mark.setBackground(shape(BRAND, 10, Color.TRANSPARENT));
        brand.addView(mark, new LinearLayout.LayoutParams(dp(40), dp(40)));
        TextView name = text("CloudBoard", 20, INK, true);
        name.setPadding(dp(10), 0, 0, 0);
        brand.addView(name);
        add(root, brand, 0);

        boolean paired = store.paired();
        add(root, text(paired ? "Clipboard" : "Pair this device", 33, INK, true), 24);
        add(root, text(paired ? "Send and retrieve items from your connected devices."
            : "Generate a pairing code in the CloudBoard web dashboard.", 15, MUTED, false), 5);
        status = text(paired ? "Device paired" : "Ready to pair", 14, BRAND, true);
        status.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        status.setPadding(dp(12), dp(10), dp(12), dp(10));
        status.setBackground(shape(TINT, 10, Color.TRANSPARENT));
        add(root, status, 16);

        historyList = null;
        syncStatus = null;
        syncControl = null;
        if (paired) pairedUi(); else pairUi();
        setContentView(scroll);
    }

    private void pairUi() {
        LinearLayout card = card();
        EditText url = field(card, "Server URL", store.apiUrl(), InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI, 250);
        EditText code = field(card, "Six-digit pairing code", "", InputType.TYPE_CLASS_NUMBER, 6);
        EditText name = field(card, "Device name", Build.MANUFACTURER + " " + Build.MODEL, InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_WORDS, 80);
        add(card, button("Pair device", true, view -> {
            if (queued > 0) return;
            String server = SecureStore.trimUrl(url.getText().toString());
            String digits = code.getText().toString();
            String device = name.getText().toString().trim();
            Uri endpoint = Uri.parse(server);
            if (!"https".equalsIgnoreCase(endpoint.getScheme()) || endpoint.getHost() == null
                || endpoint.getUserInfo() != null || endpoint.getQuery() != null || endpoint.getFragment() != null) {
                url.setError("Enter an HTTPS CloudBoard server URL");
                return;
            }
            if (!digits.matches("[0-9]{6}")) { code.setError("Enter all six digits"); return; }
            if (device.isEmpty()) { name.setError("Enter a device name"); return; }
            run("Pairing…", "", () -> {
                JSONObject pairing = CloudBoardClient.pair(server, digits, device);
                store.savePairing(server, pairing.getString("deviceId"), pairing.getString("deviceToken"));
                ui(() -> {
                    buildUi();
                    startSync(true);
                });
            });
        }), 15);
    }

    private void pairedUi() {
        LinearLayout transfer = card();
        add(transfer, text("Quick actions", 18, INK, true), 0);
        add(transfer, button("Paste and send", true, view -> sendClipboard(false)), 11);
        add(transfer, button("Get latest", false, view -> receive(null)), 8);
        add(transfer, text("Open CloudBoard to sync your latest copy, or use Share → CloudBoard from another app.", 14, MUTED, false), 10);

        LinearLayout history = card();
        add(history, text("Recent history", 18, INK, true), 0);
        add(history, button("Refresh history", false, view -> refreshHistory()), 10);
        historyList = stack();
        add(history, historyList, 5);
        showHistory(null);

        LinearLayout sync = card();
        add(sync, text("Incoming sync", 18, INK, true), 0);
        syncStatus = text("", 14, MUTED, false);
        add(sync, syncStatus, 5);
        syncControl = button("", false, view -> {
            if (SyncService.isRunning()) {
                stopService(new Intent(this, SyncService.class));
                showStatus("Incoming sync stopped", false);
                scheduleSyncStatus();
            } else {
                startSync(false);
            }
        });
        add(sync, syncControl, 10);
        updateSyncUi();

        add(root, button("Unpair this device", false, view -> {
            if (queued > 0) return;
            new AlertDialog.Builder(this).setTitle("Unpair this device?")
                .setMessage("You’ll need a new pairing code to connect this app again.")
                .setNegativeButton("Cancel", null)
                .setPositiveButton("Unpair", (dialog, which) -> {
                    if (queued > 0) return;
                    stopService(new Intent(this, SyncService.class));
                    getSystemService(android.app.NotificationManager.class).cancelAll();
                    store.clear();
                    buildUi();
                }).show();
        }), 16);
    }

    private void refreshHistory() {
        run("Loading history…", "History updated", this::loadHistory);
    }

    private void loadHistory() throws Exception {
        JSONArray items = CloudBoardClient.history(store);
        ui(() -> showHistory(items));
    }

    private void uploadAndRefresh(String waiting, String success, Task upload, boolean queue) {
        run(waiting, "", () -> {
            try {
                upload.run();
            } catch (Exception failure) {
                SyncService.notifyUpload(this, false);
                throw failure;
            }
            SyncService.notifyUpload(this, true);
            try {
                loadHistory();
                ui(() -> showStatus(success, false));
            } catch (Exception historyFailure) {
                ui(() -> showStatus(success + ". Refresh history to see the item.", false));
            }
        }, queue);
    }

    private void showHistory(JSONArray items) {
        if (historyList == null) return;
        historyList.removeAllViews();
        if (items == null || items.length() == 0) {
            add(historyList, text(items == null ? "Refresh to check for items." : "Your clipboard history is empty.", 14, MUTED, false), 8);
            return;
        }
        for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.optJSONObject(i);
            if (item == null) continue;
            String id = item.optString("id");
            String kind = item.optString("contentType");
            boolean image = "IMAGE".equals(kind);
            String label = image ? "Image" : "URL".equals(kind) ? "Link" : "Text";
            View divider = new View(this);
            divider.setBackgroundColor(LINE);
            LinearLayout.LayoutParams line = new LinearLayout.LayoutParams(-1, dp(1));
            line.topMargin = dp(10);
            historyList.addView(divider, line);
            TextView preview = text(image ? "Clipboard image" : item.optString("preview"), 15, INK, true);
            preview.setMaxLines(2);
            preview.setEllipsize(TextUtils.TruncateAt.END);
            add(historyList, preview, 9);
            String details = label + " · " + item.optString("sourceDevice");
            try {
                details += " · " + historyTime.format(Date.from(Instant.parse(item.optString("createdAt"))));
            } catch (DateTimeParseException ignored) {
                // Older responses may lack a timestamp.
            }
            add(historyList, text(details, 13, MUTED, false), 3);
            String source = item.optString("sourceDevice");
            Button restore = button(image ? "Copy image" : "Copy item", false, view -> receive(id));
            restore.setContentDescription((image ? "Copy image" : "Copy item") + " from " + source);
            if (image) {
                LinearLayout actions = new LinearLayout(this);
                actions.addView(restore, new LinearLayout.LayoutParams(0, -2, 1));
                Button save = button("Save image", false, view -> saveImage(id));
                save.setContentDescription("Save image from " + source);
                LinearLayout.LayoutParams saveLayout = new LinearLayout.LayoutParams(0, -2, 1);
                saveLayout.setMarginStart(dp(8));
                actions.addView(save, saveLayout);
                add(historyList, actions, 7);
            } else {
                add(historyList, restore, 7);
            }
        }
    }

    private boolean handleIntent(Intent intent) {
        if (intent == null) return false;
        String action = intent.getAction();
        if (!store.paired()) {
            if (Intent.ACTION_SEND.equals(action)) showStatus("Pair this device, then share the item again.", false);
            return false;
        }
        if (ACTION_APPLY_ITEM.equals(action)) {
            String id = intent.getStringExtra(EXTRA_ITEM_ID);
            if (id != null && !id.isEmpty()) receive(id);
        } else if (ACTION_GET_LATEST.equals(action)) {
            receive(null);
        } else if (ACTION_SEND_CLIPBOARD.equals(action) && clipboardSendComponent(this).equals(intent.getComponent())) {
            pendingNotificationSend = true;
            scheduleClipboardUpload();
        } else if (Intent.ACTION_SEND.equals(action)) {
            String type = intent.getType();
            if (type != null && type.startsWith("image/")) {
                Uri stream = Build.VERSION.SDK_INT >= 33 ? intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri.class)
                    : intent.getParcelableExtra(Intent.EXTRA_STREAM);
                if (stream != null && "content".equals(stream.getScheme())) {
                    uploadAndRefresh("Sending image…", "Image sent to CloudBoard",
                        () -> CloudBoardClient.sendImage(store, getContentResolver(), stream), true);
                }
            } else {
                CharSequence shared = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
                if (shared != null && shared.length() > 0) {
                    uploadAndRefresh("Sending…", "Sent to CloudBoard",
                        () -> CloudBoardClient.sendText(store, shared.toString()), true);
                }
            }
        } else {
            return false;
        }
        intent.setAction(null);
        return true;
    }

    static ComponentName clipboardSendComponent(Context context) {
        return new ComponentName(context, "com.cloudboard.android.SendClipboardAction");
    }

    private void sendClipboard(boolean automatic) {
        if (!store.paired() || !hasWindowFocus() || (automatic && pendingNotificationSend)) {
            return;
        }
        if (!automatic && queued > 0) return;
        ClipData clip = clipboard.getPrimaryClip();
        if (clip != null && clip.getItemCount() > 0) {
            PersistableBundle extras = clip.getDescription().getExtras();
            if (automatic && extras != null && extras.getBoolean(ClipboardActions.REMOTE_CLIP)) return;
            long timestamp = clip.getDescription().getTimestamp();
            if (automatic && (timestamp <= 0 || queuedClipboardTimes.contains(timestamp)
                || timestamp == store.lastSentClipboardTime())) return;
            ClipData.Item item = clip.getItemAt(0);
            Uri uri = item.getUri();
            if (uri != null && "content".equals(uri.getScheme()) && clip.getDescription().hasMimeType("image/*")) {
                sendCopiedItem(timestamp, automatic, "Image sent to CloudBoard",
                    () -> CloudBoardClient.sendImage(store, getContentResolver(), uri));
                return;
            }
            CharSequence value = item.getText();
            if (value != null && value.length() > 0) {
                String text = value.toString();
                sendCopiedItem(timestamp, automatic, "Copied text synced", () -> CloudBoardClient.sendText(store, text));
                return;
            }
        }
        if (!automatic) showStatus("Copy some text or share an image to CloudBoard.", false);
    }

    private void sendCopiedItem(long timestamp, boolean automatic, String message, Task upload) {
        queuedClipboardTimes.add(timestamp);
        uploadAndRefresh("Sending…", message, () -> {
            try {
                upload.run();
                store.setLastSentClipboardTime(timestamp);
            } finally {
                ui(() -> queuedClipboardTimes.remove(timestamp));
            }
        }, automatic);
    }

    private void receive(String id) {
        run(id == null ? "Getting latest…" : "Opening item…", "", () -> {
            JSONObject item = id == null ? CloudBoardClient.latest(store) : CloudBoardClient.item(store, id);
            String itemId = item.getString("id");
            boolean image = "IMAGE".equals(item.getString("contentType"));
            if (image) {
                ClipboardActions.copyImage(this, item, CloudBoardClient.image(store, itemId));
            } else {
                ClipboardActions.copy(this, item.getString("content"));
            }
            if (id == null) store.setLastItemId(itemId);
            ui(() -> showStatus(image ? "Image copied to your clipboard" : "Copied to your clipboard", false));
        }, true);
    }

    private void saveImage(String id) {
        run("Preparing image…", "", () -> {
            JSONObject item = CloudBoardClient.item(store, id);
            if (Build.VERSION.SDK_INT >= 29) {
                ClipboardActions.saveToPictures(getContentResolver(), item, CloudBoardClient.image(store, id));
                ui(() -> showStatus("Image saved to Pictures/CloudBoard", false));
            } else {
                Intent save = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(item.getString("mimeType")).putExtra(Intent.EXTRA_TITLE, ClipboardActions.filename(item));
                ui(() -> {
                    pendingImageId = id;
                    startActivityForResult(save, SAVE_IMAGE);
                    showStatus("Choose where to save the image.", false);
                });
            }
        });
    }

    @Override protected void onActivityResult(int request, int result, Intent intent) {
        super.onActivityResult(request, result, intent);
        if (request != SAVE_IMAGE || pendingImageId == null) return;
        String id = pendingImageId;
        pendingImageId = null;
        Uri uri = intent == null ? null : intent.getData();
        if (result != RESULT_OK || uri == null) {
            showStatus("Image save canceled", false);
            return;
        }
        run("Saving image…", "Image saved", () -> {
            ClipboardActions.write(getContentResolver(), uri, CloudBoardClient.image(store, id));
        }, true);
    }

    private void startSync(boolean pairedJustNow) {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIFICATIONS);
            return;
        }
        try {
            SyncService.start(this);
            showStatus(pairedJustNow ? "Device paired. Starting incoming sync…" : "Starting incoming sync…", false);
            scheduleSyncStatus();
        } catch (RuntimeException failure) {
            showStatus("Could not start incoming sync. Try again while CloudBoard is open.", true);
        }
    }

    @Override public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(request, permissions, results);
        if (request != NOTIFICATIONS) return;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) {
            startSync(false);
        } else {
            showStatus("Turn on CloudBoard notifications in Android Settings to enable incoming sync.", false);
        }
    }

    private void scheduleSyncStatus() {
        if (syncUpdate != null) handler.removeCallbacks(syncUpdate);
        syncUpdate = this::updateSyncUi;
        handler.postDelayed(syncUpdate, 350);
    }

    private void updateSyncUi() {
        if (syncStatus == null || syncControl == null) return;
        boolean running = SyncService.isRunning();
        syncStatus.setText(running ? "On · Checks for new items every " + SyncService.POLL_SECONDS + " seconds" : "Off · Start to receive automatic updates");
        syncControl.setText(running ? "Stop incoming sync" : "Start incoming sync");
    }

    private void run(String waiting, String success, Task task) { run(waiting, success, task, false); }

    private void run(String waiting, String success, Task task, boolean queue) {
        if (queued > 0 && !queue) return;
        queued++;
        showStatus(waiting, false);
        executor.execute(() -> {
            try {
                task.run();
                if (!success.isEmpty()) ui(() -> showStatus(success, false));
            } catch (Exception failure) {
                ui(() -> showStatus(failure.getMessage() == null ? "Could not complete the action." : failure.getMessage(), true));
            } finally {
                ui(() -> queued--);
            }
        });
    }

    private void ui(Runnable action) {
        runOnUiThread(() -> { if (!isFinishing() && !isDestroyed()) action.run(); });
    }

    private void showStatus(String message, boolean error) {
        status.setTextColor(error ? ERROR : BRAND);
        status.setText(message);
    }

    private LinearLayout stack() {
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        return layout;
    }

    private LinearLayout card() {
        LinearLayout card = stack();
        card.setPadding(dp(16), dp(16), dp(16), dp(16));
        card.setBackground(shape(Color.WHITE, 15, LINE));
        add(root, card, 15);
        return card;
    }

    private EditText field(LinearLayout parent, String label, String value, int type, int max) {
        TextView caption = text(label, 14, INK, true);
        EditText input = new EditText(this);
        input.setId(View.generateViewId());
        caption.setLabelFor(input.getId());
        add(parent, caption, 8);
        input.setInputType(type);
        input.setSingleLine(true);
        input.setFilters(new InputFilter[]{new InputFilter.LengthFilter(max)});
        input.setText(value);
        input.setTextColor(INK);
        input.setTextSize(16);
        input.setMinHeight(dp(48));
        input.setPadding(dp(10), dp(6), dp(10), dp(6));
        input.setBackground(shape(BACKGROUND, 9, LINE));
        add(parent, input, 4);
        return input;
    }

    private Button button(String label, boolean primary, View.OnClickListener click) {
        Button button = new Button(this);
        button.setText(label);
        button.setAllCaps(false);
        button.setTextColor(primary ? Color.WHITE : INK);
        button.setTextSize(15);
        button.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        button.setMinHeight(dp(48));
        button.setPadding(dp(8), dp(9), dp(8), dp(9));
        button.setBackground(new RippleDrawable(ColorStateList.valueOf(primary ? 0x36ffffff : 0x20294dce),
            shape(primary ? BRAND : BACKGROUND, 9, primary ? Color.TRANSPARENT : LINE), null));
        button.setOnClickListener(click);
        return button;
    }

    private TextView text(String value, int size, int color, boolean bold) {
        TextView view = new TextView(this);
        view.setText(value);
        view.setTextSize(size);
        view.setTextColor(color);
        if (bold) view.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        return view;
    }

    private GradientDrawable shape(int color, int radius, int stroke) {
        GradientDrawable drawable = new GradientDrawable();
        drawable.setColor(color);
        drawable.setCornerRadius(dp(radius));
        if (stroke != Color.TRANSPARENT) drawable.setStroke(dp(1), stroke);
        return drawable;
    }

    private void add(LinearLayout parent, View child, int margin) {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-1, -2);
        params.topMargin = dp(margin);
        parent.addView(child, params);
    }

    private int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }

    private interface Task { void run() throws Exception; }
}
