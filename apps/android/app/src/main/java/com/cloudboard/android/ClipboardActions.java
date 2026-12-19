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

import org.json.JSONObject;

import java.io.IOException;
import java.io.OutputStream;

final class ClipboardActions {
    static final String REMOTE_CLIP = "com.cloudboard.android.remoteClip";

    private ClipboardActions() {}

    static void copy(Context context, String text) {
        ClipData clip = ClipData.newPlainText("CloudBoard", text);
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
