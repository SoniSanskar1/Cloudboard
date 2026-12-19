package com.cloudboard.android;

import android.content.ClipData;
import android.content.ClipDescription;
import android.content.ClipboardManager;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.net.Uri;
import android.os.Build;
import android.os.PersistableBundle;
import android.provider.MediaStore;

import androidx.core.content.FileProvider;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.Arrays;
import java.util.Comparator;
import java.util.concurrent.TimeUnit;

final class ClipboardActions {
    static final String REMOTE_CLIP = "com.cloudboard.android.remoteClip";
    private static final int CACHED_IMAGES = 8;
    private static final long CACHE_AGE_MS = TimeUnit.HOURS.toMillis(2);

    private ClipboardActions() {}

    static void copy(Context context, String text) {
        copyClip(context, ClipData.newPlainText("CloudBoard", text));
    }

    static synchronized void copyImage(Context context, JSONObject item, byte[] image) throws Exception {
        String mime = item.getString("mimeType");
        String extension;
        switch (mime) {
            case "image/png": extension = ".png"; break;
            case "image/jpeg": extension = ".jpg"; break;
            default: throw new IOException("Unsupported clipboard image type");
        }
        if (image.length == 0 || image.length > 3 * 1024 * 1024) throw new IOException("Invalid clipboard image size");
        File directory = new File(context.getCacheDir(), "clipboard-images");
        if (!directory.isDirectory() && !directory.mkdirs()) throw new IOException("Could not prepare clipboard storage");
        File file = File.createTempFile("cloudboard-", extension, directory);
        try {
            try (OutputStream output = new FileOutputStream(file)) {
                output.write(image);
            }
            Uri uri = FileProvider.getUriForFile(context, context.getPackageName() + ".clipboard", file, filename(item));
            copyClip(context, ClipData.newUri(context.getContentResolver(), "CloudBoard image", uri));
        } catch (Exception failure) {
            file.delete();
            throw failure;
        }
        File[] cached = directory.listFiles();
        if (cached == null) return;
        Arrays.sort(cached, Comparator.comparingLong(File::lastModified).reversed());
        long cutoff = System.currentTimeMillis() - CACHE_AGE_MS;
        int kept = 1;
        for (File entry : cached) {
            if (entry.equals(file)) continue;
            if (entry.lastModified() < cutoff || kept >= CACHED_IMAGES) {
                entry.delete();
            } else {
                kept++;
            }
        }
    }

    private static void copyClip(Context context, ClipData clip) {
        PersistableBundle extras = new PersistableBundle();
        extras.putBoolean(REMOTE_CLIP, true);
        if (Build.VERSION.SDK_INT >= 33) extras.putBoolean(ClipDescription.EXTRA_IS_SENSITIVE, true);
        clip.getDescription().setExtras(extras);
        context.getSystemService(ClipboardManager.class).setPrimaryClip(clip);
    }

    static String filename(JSONObject item) throws Exception {
        String extension = "image/png".equals(item.optString("mimeType")) ? ".png" : ".jpg";
        return "CloudBoard-" + item.getString("id") + extension;
    }

    static void saveToPictures(ContentResolver resolver, JSONObject item, byte[] image) throws Exception {
        ContentValues values = new ContentValues();
        values.put(MediaStore.Images.Media.DISPLAY_NAME, filename(item));
        values.put(MediaStore.Images.Media.MIME_TYPE, item.getString("mimeType"));
        values.put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/CloudBoard");
        values.put(MediaStore.Images.Media.IS_PENDING, 1);
        Uri uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
        if (uri == null) throw new IOException("Could not create the image");
        try {
            write(resolver, uri, image);
            values.clear();
            values.put(MediaStore.Images.Media.IS_PENDING, 0);
            if (resolver.update(uri, values, null, null) != 1) throw new IOException("Could not publish the image");
        } catch (Exception failure) {
            resolver.delete(uri, null, null);
            throw failure;
        }
    }

    static void write(ContentResolver resolver, Uri uri, byte[] image) throws IOException {
        try (OutputStream output = resolver.openOutputStream(uri)) {
            if (output == null) throw new IOException("Could not open the image destination");
            output.write(image);
        }
    }
}
