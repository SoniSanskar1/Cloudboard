package com.cloudboard.android;

import android.content.ContentResolver;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import org.json.JSONObject;
import org.json.JSONArray;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

final class CloudBoardClient {
    static JSONObject pair(String apiUrl,String code,String name)throws Exception{
        JSONObject body=new JSONObject().put("pairingCode",code).put("deviceName",name).put("platform","ANDROID_NATIVE");
        return data(request(SecureStore.trimUrl(apiUrl)+"/api/v1/devices/pair","POST","application/json",body.toString().getBytes(StandardCharsets.UTF_8),null,null));
    }
    static void sendText(SecureStore store,String text)throws Exception{
        String type=text.matches("(?i)^https?://\\S+$")?"URL":"TEXT",mime=type.equals("URL")?"text/uri-list":"text/plain";
        JSONObject body=new JSONObject().put("contentType",type).put("mimeType",mime).put("content",text).put("idempotencyKey",UUID.randomUUID().toString());
        request(store.apiUrl()+"/api/v1/clipboard","POST","application/json",body.toString().getBytes(StandardCharsets.UTF_8),store.token(),null);
    }
    static void sendImage(SecureStore store,ContentResolver resolver,Uri uri)throws Exception{
        byte[] bytes=jpegUnderLimit(resolver,uri); request(store.apiUrl()+"/api/v1/clipboard/image","POST","image/jpeg",bytes,store.token(),UUID.randomUUID().toString());
    }
    static JSONObject latest(SecureStore store)throws Exception{return data(request(store.apiUrl()+"/api/v1/clipboard/latest","GET",null,null,store.token(),null));}
    static JSONObject item(SecureStore store, String id) throws Exception {
        return data(request(store.apiUrl() + "/api/v1/clipboard/" + Uri.encode(id), "GET", null, null, store.token(), null));
    }
    static JSONArray history(SecureStore store) throws Exception {
        byte[] response = request(store.apiUrl() + "/api/v1/clipboard?limit=30", "GET", null, null, store.token(), null);
        return new JSONObject(new String(response, StandardCharsets.UTF_8)).getJSONArray("data");
    }
    static byte[] image(SecureStore store,String id)throws Exception{return request(store.apiUrl()+"/api/v1/clipboard/"+Uri.encode(id)+"/content","GET",null,null,store.token(),null);}
    private static byte[] request(String url,String method,String type,byte[] body,String token,String idempotency)throws Exception{
        HttpURLConnection c=(HttpURLConnection)new URL(url).openConnection();c.setRequestMethod(method);c.setConnectTimeout(15000);c.setReadTimeout(30000);c.setRequestProperty("Accept","application/json");
        if(token!=null)c.setRequestProperty("Authorization","Bearer "+token);if(type!=null)c.setRequestProperty("Content-Type",type);if(idempotency!=null)c.setRequestProperty("idempotency-key",idempotency);
        if(body!=null){c.setDoOutput(true);c.setFixedLengthStreamingMode(body.length);try(OutputStream out=c.getOutputStream()){out.write(body);}}
        int status=c.getResponseCode();InputStream stream=status>=400?c.getErrorStream():c.getInputStream();byte[] result=readAll(stream);c.disconnect();
        if(status>=400){String message="CloudBoard returned "+status;try{message=new JSONObject(new String(result,StandardCharsets.UTF_8)).getJSONObject("error").getString("message");}catch(Exception ignored){}throw new Exception(message);}return result;
    }
    private static JSONObject data(byte[] bytes)throws Exception{return new JSONObject(new String(bytes,StandardCharsets.UTF_8)).getJSONObject("data");}
    private static byte[] readAll(InputStream stream)throws Exception{if(stream==null)return new byte[0];try(InputStream in=stream;ByteArrayOutputStream out=new ByteArrayOutputStream()){byte[] buffer=new byte[8192];for(int count;(count=in.read(buffer))!=-1;)out.write(buffer,0,count);return out.toByteArray();}}
    private static byte[] jpegUnderLimit(ContentResolver resolver,Uri uri)throws Exception{
        BitmapFactory.Options bounds = new BitmapFactory.Options();
        bounds.inJustDecodeBounds = true;
        try (InputStream in = resolver.openInputStream(uri)) { BitmapFactory.decodeStream(in, null, bounds); }
        BitmapFactory.Options decode = new BitmapFactory.Options();
        decode.inSampleSize = 1;
        while (Math.max(bounds.outWidth, bounds.outHeight) / decode.inSampleSize >= 4400) decode.inSampleSize *= 2;
        Bitmap bitmap;
        try (InputStream in = resolver.openInputStream(uri)) { bitmap = BitmapFactory.decodeStream(in, null, decode); }
        if (bitmap == null) throw new Exception("Unable to read image");
        int longest = Math.max(bitmap.getWidth(), bitmap.getHeight());
        if (longest > 2200) {
            Bitmap scaled = Bitmap.createScaledBitmap(bitmap, Math.max(1, bitmap.getWidth() * 2200 / longest),
                Math.max(1, bitmap.getHeight() * 2200 / longest), true);
            bitmap.recycle();
            bitmap = scaled;
        }
        for(int quality:new int[]{90,80,70,60,50,40}){ByteArrayOutputStream out=new ByteArrayOutputStream();bitmap.compress(Bitmap.CompressFormat.JPEG,quality,out);if(out.size()<=3*1024*1024)return out.toByteArray();}
        throw new Exception("Image cannot be compressed below 3 MB");
    }
}
