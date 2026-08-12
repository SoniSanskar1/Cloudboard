package com.cloudboard.android;

import android.content.ContentResolver;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

final class CloudBoardClient {
    static JSONObject pair(String apiUrl,String code,String name)throws Exception{
        JSONObject body=new JSONObject().put("pairingCode",code).put("deviceName",name).put("platform","ANDROID_NATIVE");
        return data(request(SecureStore.trimUrl(apiUrl)+"/api/v1/devices/pair","POST","application/json",body.toString().getBytes(StandardCharsets.UTF_8),null,null));
    }
    static void sendText(SecureStore store,String text)throws Exception{
        String type=text.matches("(?i)^https?://\\S+$")?"URL":"TEXT",mime=type.equals("URL")?"text/uri-list":"text/plain";
        JSONObject body=new JSONObject().put("contentType",type).put("mimeType",mime).put("content",text).put("idempotencyKey",sha256(text.getBytes(StandardCharsets.UTF_8)));
        request(store.apiUrl()+"/api/v1/clipboard","POST","application/json",body.toString().getBytes(StandardCharsets.UTF_8),store.token(),null);
    }
    static void sendImage(SecureStore store,ContentResolver resolver,Uri uri)throws Exception{
        byte[] bytes=jpegUnderLimit(resolver,uri); request(store.apiUrl()+"/api/v1/clipboard/image","POST","image/jpeg",bytes,store.token(),sha256(bytes));
    }
    static JSONObject latest(SecureStore store)throws Exception{return data(request(store.apiUrl()+"/api/v1/clipboard/latest","GET",null,null,store.token(),null));}
    static byte[] image(SecureStore store,String id)throws Exception{return request(store.apiUrl()+"/api/v1/clipboard/"+id+"/content","GET",null,null,store.token(),null);}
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
        Bitmap bitmap;try(InputStream in=resolver.openInputStream(uri)){bitmap=BitmapFactory.decodeStream(in);}if(bitmap==null)throw new Exception("Unable to read image");
        while(bitmap.getWidth()>2200||bitmap.getHeight()>2200){bitmap=Bitmap.createScaledBitmap(bitmap,Math.max(1,bitmap.getWidth()*3/4),Math.max(1,bitmap.getHeight()*3/4),true);}
        for(int quality:new int[]{90,80,70,60,50,40}){ByteArrayOutputStream out=new ByteArrayOutputStream();bitmap.compress(Bitmap.CompressFormat.JPEG,quality,out);if(out.size()<=3*1024*1024)return out.toByteArray();}
        throw new Exception("Image cannot be compressed below 3 MB");
    }
    private static String sha256(byte[] bytes)throws Exception{byte[] hash=MessageDigest.getInstance("SHA-256").digest(bytes);StringBuilder out=new StringBuilder();for(byte b:hash)out.append(String.format("%02x",b));return out.toString();}
}
