package com.cloudboard.android;

import android.app.*;
import android.content.Context;
import android.content.Intent;
import android.os.IBinder;
import org.json.JSONObject;
import java.util.concurrent.*;

public class SyncService extends Service {
    static final String CHANNEL_SYNC="cloudboard_sync",CHANNEL_ITEMS="cloudboard_items";
    private final ScheduledExecutorService executor=Executors.newSingleThreadScheduledExecutor();private SecureStore store;
    @Override public void onCreate(){super.onCreate();store=new SecureStore(this);channels();startForeground(10,monitorNotification());executor.scheduleWithFixedDelay(this::poll,2,15,TimeUnit.SECONDS);}
    @Override public int onStartCommand(Intent intent,int flags,int startId){return START_STICKY;}
    @Override public void onDestroy(){executor.shutdownNow();super.onDestroy();}
    @Override public IBinder onBind(Intent intent){return null;}
    private void poll(){if(!store.paired())return;try{JSONObject item=CloudBoardClient.latest(store);String id=item.getString("id");if(id.equals(store.lastItemId()))return;store.setLastItemId(id);notifyItem(item);}catch(Exception ignored){}}
    private void notifyItem(JSONObject item)throws Exception{
        String type=item.getString("contentType"),preview=type.equals("IMAGE")?"New image from CloudBoard":item.optString("content","New CloudBoard item");
        Intent open=new Intent(this,MainActivity.class).setAction(MainActivity.ACTION_GET_LATEST).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pending=PendingIntent.getActivity(this,11,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        Notification notification=new Notification.Builder(this,CHANNEL_ITEMS).setSmallIcon(com.cloudboard.android.R.drawable.ic_cloudboard).setContentTitle("CloudBoard: "+(type.equals("IMAGE")?"image available":"tap to copy")).setContentText(preview).setStyle(new Notification.BigTextStyle().bigText(preview)).setContentIntent(pending).setAutoCancel(true).build();
        ((NotificationManager)getSystemService(NOTIFICATION_SERVICE)).notify(11,notification);
    }
    private Notification monitorNotification(){Intent open=new Intent(this,MainActivity.class);PendingIntent p=PendingIntent.getActivity(this,10,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);return new Notification.Builder(this,CHANNEL_SYNC).setSmallIcon(R.drawable.ic_cloudboard).setContentTitle("CloudBoard sync is active").setContentText("Watching for new items from your devices").setContentIntent(p).setOngoing(true).build();}
    private void channels(){NotificationManager n=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);n.createNotificationChannel(new NotificationChannel(CHANNEL_SYNC,"CloudBoard background sync",NotificationManager.IMPORTANCE_LOW));n.createNotificationChannel(new NotificationChannel(CHANNEL_ITEMS,"New CloudBoard items",NotificationManager.IMPORTANCE_HIGH));}
    static void start(Context context){context.startForegroundService(new Intent(context,SyncService.class));}
}
