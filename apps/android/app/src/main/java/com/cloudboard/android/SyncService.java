package com.cloudboard.android;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.IBinder;

import org.json.JSONObject;

import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

public class SyncService extends Service {
    private static final String CHANNEL_SYNC = "cloudboard_sync";
    private static final String CHANNEL_ITEMS = "cloudboard_items";
    private static final String ACTION_APPLY = "com.cloudboard.android.service.APPLY_ITEM";
    static final int POLL_SECONDS = 5;
    private final ScheduledExecutorService executor = Executors.newSingleThreadScheduledExecutor();
    private static volatile boolean running;
    private SecureStore store;
    private NotificationManager notifications;

    @Override public void onCreate() {
        super.onCreate();
        store = new SecureStore(this);
        notifications = getSystemService(NotificationManager.class);
        notifications.createNotificationChannel(new NotificationChannel(CHANNEL_SYNC, "CloudBoard background sync", NotificationManager.IMPORTANCE_LOW));
        notifications.createNotificationChannel(new NotificationChannel(CHANNEL_ITEMS, "New CloudBoard items", NotificationManager.IMPORTANCE_HIGH));
        startForeground(10, notification(CHANNEL_SYNC, "Incoming sync is active", "Watching for new items from your devices")
            .setContentIntent(PendingIntent.getActivity(this, 10, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE))
            .setOngoing(true).build());
        running = true;
        executor.scheduleWithFixedDelay(this::poll, 1, POLL_SECONDS, TimeUnit.SECONDS);
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (!store.paired()) {
            stopSelf();
            return START_NOT_STICKY;
        }
        if (intent != null && ACTION_APPLY.equals(intent.getAction())) {
            String id = intent.getStringExtra(MainActivity.EXTRA_ITEM_ID);
            if (id != null) executor.execute(() -> apply(id));
        }
        return START_STICKY;
    }

    @Override public void onTimeout(int startId, int foregroundServiceType) {
        stopSelf();
    }

    @Override public void onDestroy() {
        running = false;
        executor.shutdownNow();
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent intent) { return null; }

    static boolean isRunning() { return running; }

    static void start(Context context) {
        context.startForegroundService(new Intent(context, SyncService.class));
    }

    private void poll() {
        String device = store.deviceId();
        if (device.isEmpty()) return;
        try {
            JSONObject item = CloudBoardClient.latest(store);
            String id = item.getString("id");
            if (!running || !device.equals(store.deviceId()) || id.equals(store.lastItemId())) return;
            boolean image = "IMAGE".equals(item.getString("contentType"));
            try {
                if (!copyItem(item, device)) return;
                notifyAction(id, image ? "Image copied to clipboard" : "Copied to clipboard",
                    image ? "Paste in an app that supports images" : "Tap to copy this item again");
            } catch (SecurityException unavailable) {
                notifyInActivity(id, image ? "New CloudBoard image" : "New CloudBoard item",
                    "Open CloudBoard to copy this item");
            }
            store.setLastItemId(id);
        } catch (Exception ignored) {
            // Recheck the server on the next poll.
        }
    }

    private void apply(String id) {
        String device = store.deviceId();
        try {
            JSONObject item = CloudBoardClient.item(store, id);
            if (!copyItem(item, device)) return;
            boolean image = "IMAGE".equals(item.getString("contentType"));
            publish(id, image ? "Image copied to clipboard" : "Copied to clipboard",
                image ? "Paste in an app that supports images" : "Paste it in another app", null);
        } catch (Exception failure) {
            if (running && device.equals(store.deviceId())) {
                notifyInActivity(id, "Could not apply CloudBoard item", "Open CloudBoard to try again");
            }
        }
    }

    private boolean copyItem(JSONObject item, String device) throws Exception {
        if (!running || !device.equals(store.deviceId())) return false;
        if ("IMAGE".equals(item.getString("contentType"))) {
            byte[] bytes = CloudBoardClient.image(store, item.getString("id"));
            if (!running || !device.equals(store.deviceId())) return false;
            ClipboardActions.copyImage(this, item, bytes);
        } else {
            ClipboardActions.copy(this, item.getString("content"));
        }
        return true;
    }

    private void notifyAction(String id, String title, String message) {
        Intent intent = new Intent(this, SyncService.class).setAction(ACTION_APPLY)
            .setData(Uri.parse("cloudboard://clipboard/" + id)).putExtra(MainActivity.EXTRA_ITEM_ID, id);
        publish(id, title, message, PendingIntent.getForegroundService(this, 0, intent, PendingIntent.FLAG_IMMUTABLE));
    }

    private void notifyInActivity(String id, String title, String message) {
        Intent intent = new Intent(this, MainActivity.class).setAction(MainActivity.ACTION_APPLY_ITEM)
            .setData(Uri.parse("cloudboard://clipboard/" + id)).putExtra(MainActivity.EXTRA_ITEM_ID, id)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP);
        publish(id, title, message, PendingIntent.getActivity(this, 0, intent, PendingIntent.FLAG_IMMUTABLE));
    }

    private void publish(String id, String title, String message, PendingIntent action) {
        notifications.notify(id, 11, notification(CHANNEL_ITEMS, title, message)
            .setContentIntent(action).setAutoCancel(true).build());
    }

    private Notification.Builder notification(String channel, String title, String message) {
        return new Notification.Builder(this, channel).setSmallIcon(R.drawable.ic_cloudboard)
            .setContentTitle(title).setContentText(message).setVisibility(Notification.VISIBILITY_PRIVATE);
    }
}
