package com.cloudboard.android;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

final class SecureStore {
    private static final String ALIAS = "cloudboard_device_token";
    private final SharedPreferences prefs;
    SecureStore(Context context) { prefs = context.getSharedPreferences("cloudboard", Context.MODE_PRIVATE); }
    String apiUrl() { return prefs.getString("apiUrl", "https://cloudboard-desktop-rxqf.vercel.app"); }
    String deviceId() { return prefs.getString("deviceId", ""); }
    String lastItemId() { return prefs.getString("lastItemId", ""); }
    long lastSentClipboardTime() { return prefs.getLong("lastSentClipboardTime", 0); }
    boolean paired() { return !token().isEmpty(); }
    void setLastItemId(String value) { prefs.edit().putString("lastItemId", value).apply(); }
    void setLastSentClipboardTime(long value) { prefs.edit().putLong("lastSentClipboardTime", value).apply(); }
    void savePairing(String apiUrl, String deviceId, String token) throws Exception {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding"); cipher.init(Cipher.ENCRYPT_MODE, key());
        byte[] encrypted = cipher.doFinal(token.getBytes(StandardCharsets.UTF_8));
        prefs.edit().putString("apiUrl", trimUrl(apiUrl)).putString("deviceId", deviceId)
            .putString("token", Base64.encodeToString(encrypted, Base64.NO_WRAP))
            .putString("tokenIv", Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP)).apply();
    }
    String token() {
        try {
            String value=prefs.getString("token", ""), iv=prefs.getString("tokenIv", ""); if(value.isEmpty())return "";
            Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding"); cipher.init(Cipher.DECRYPT_MODE,key(),new GCMParameterSpec(128,Base64.decode(iv,Base64.NO_WRAP)));
            return new String(cipher.doFinal(Base64.decode(value,Base64.NO_WRAP)),StandardCharsets.UTF_8);
        } catch(Exception ignored) { return ""; }
    }
    void clear() { prefs.edit().clear().apply(); }
    private SecretKey key() throws Exception {
        KeyStore store=KeyStore.getInstance("AndroidKeyStore"); store.load(null);
        if(store.containsAlias(ALIAS))return ((KeyStore.SecretKeyEntry)store.getEntry(ALIAS,null)).getSecretKey();
        KeyGenerator generator=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return generator.generateKey();
    }
    static String trimUrl(String value) { return value.trim().replaceAll("/+$", ""); }
}
