package com.rufat.podhod;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import java.io.File;
import java.io.FileOutputStream;
import java.util.UUID;

/** Держит связь с браслетом и раз в минуту записывает пульс в файл, пока приложение свёрнуто. Пишется только время и число ударов. */
public class HrBgService extends Service {
    static final String PREFS = "hrbg";
    static final String FILE = "hrbg.csv";
    static final String CH = "hrbg";
    static final UUID HRS = UUID.fromString("0000180d-0000-1000-8000-00805f9b34fb");
    static final UUID HRC = UUID.fromString("00002a37-0000-1000-8000-00805f9b34fb");
    static final UUID CCC = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb");
    static final Object LOCK = new Object();
    static volatile boolean running = false;
    static volatile boolean connected = false;
    static volatile int lastBpm = 0;
    static volatile long lastAt = 0;
    static volatile String lastErr = "";
    static volatile boolean full = false; /* файл замеров заполнен, ждём, пока приложение заберёт */
    private volatile BluetoothGatt gatt;
    private long lastSaved = 0;
    static volatile int rearm = 0;
    private String mac = null;
    private long downSince = 0; /* с какого времени нет связи */
    private long lastTry = 0; /* когда создавали связь */
    private boolean heard = false; /* приёмник состояния Bluetooth подключён */
    /** Bluetooth выключили и включили (или был режим полёта): старая связь уже не оживёт, нужна новая. */
    private final BroadcastReceiver btState = new BroadcastReceiver() {
        @Override
        public void onReceive(Context c, Intent i) {
            int s = i.getIntExtra(BluetoothAdapter.EXTRA_STATE, -1);
            if (s == BluetoothAdapter.STATE_TURNING_OFF || s == BluetoothAdapter.STATE_OFF) { drop(); show("Пульс с браслета: Bluetooth выключен"); }
            else if (s == BluetoothAdapter.STATE_ON && mac != null) { drop(); connect(mac); show("Пульс с браслета: жду браслет"); }
        }
    };
    private final Handler handler = new Handler(Looper.getMainLooper());
    /** Сторож: если связь есть, а значений нет полторы минуты (другая часть приложения или браслет выключили передачу), включаем уведомления заново. */
    private final Runnable watchdog = new Runnable() {
        @Override
        public void run() {
            try {
                if (gatt != null && connected && System.currentTimeMillis() - lastAt > 90000) {
                    rearm++;
                    if (!enable(gatt)) gatt.discoverServices();
                }
                if (mac != null && NfLogic.hrRebuild(connected, System.currentTimeMillis(), downSince, lastTry)) { drop(); connect(mac); }
            } catch (SecurityException e) { lastErr = "нет разрешения Bluetooth";
            } catch (Exception e) { lastErr = String.valueOf(e.getMessage()); }
            handler.postDelayed(this, 60000);
        }
    };

    private boolean enable(BluetoothGatt g) {
        BluetoothGattService s = g.getService(HRS);
        BluetoothGattCharacteristic c = s != null ? s.getCharacteristic(HRC) : null;
        if (c == null) return false;
        g.setCharacteristicNotification(c, true);
        BluetoothGattDescriptor d = c.getDescriptor(CCC);
        if (d != null) { d.setValue(BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE); g.writeDescriptor(d); }
        return true;
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        SharedPreferences sp = getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String was = mac;
        mac = intent != null ? intent.getStringExtra("mac") : null;
        if (mac == null) mac = sp.getString("mac", null);
        if (mac == null) { stopSelf(); return START_NOT_STICKY; }
        if (was != null && !was.equals(mac)) drop(); /* выбрали другое устройство */
        sp.edit().putString("mac", mac).apply();
        try {
            Notification n = note("Пульс с браслета: подключаюсь");
            if (Build.VERSION.SDK_INT >= 29) startForeground(7411, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE);
            else startForeground(7411, n);
        } catch (Exception e) { lastErr = "служба: " + e.getMessage(); stopSelf(); return START_NOT_STICKY; }
        running = true;
        if (downSince == 0) downSince = System.currentTimeMillis();
        if (!heard) try { registerReceiver(btState, new IntentFilter(BluetoothAdapter.ACTION_STATE_CHANGED)); heard = true; } catch (Exception e) { /* останется сторож */ }
        connect(mac);
        handler.removeCallbacks(watchdog);
        handler.postDelayed(watchdog, 60000);
        return START_STICKY;
    }

    private Notification note(String text) {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm != null && nm.getNotificationChannel(CH) == null) {
            NotificationChannel c = new NotificationChannel(CH, "Пульс в фоне", NotificationManager.IMPORTANCE_LOW);
            c.setShowBadge(false);
            nm.createNotificationChannel(c);
        }
        Intent open = new Intent(this, MainActivity.class);
        PendingIntent pi = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CH) : new Notification.Builder(this);
        return b.setContentTitle("NookFit").setContentText(text).setSmallIcon(android.R.drawable.ic_menu_compass).setOngoing(true).setContentIntent(pi).build();
    }

    private void show(String text) {
        try {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.notify(7411, note(text));
        } catch (Exception e) { /* уведомления запрещены: работаем без текста */ }
    }

    /** Закрыть связь: дальше либо новая связь, либо остановка. */
    private void drop() {
        try { if (gatt != null) { gatt.disconnect(); gatt.close(); } } catch (Exception e) { /* уже закрыто */ }
        gatt = null;
        if (connected || downSince == 0) downSince = System.currentTimeMillis();
        connected = false;
    }

    private void connect(String mac) {
        try {
            if (gatt != null) return;
            lastTry = System.currentTimeMillis();
            BluetoothManager bm = (BluetoothManager) getSystemService(Context.BLUETOOTH_SERVICE);
            BluetoothAdapter ad = bm != null ? bm.getAdapter() : null;
            if (ad == null) { lastErr = "нет Bluetooth"; return; }
            BluetoothDevice dev = ad.getRemoteDevice(mac);
            gatt = dev.connectGatt(this, true, cb, BluetoothDevice.TRANSPORT_LE);
            lastErr = "";
        } catch (SecurityException e) { lastErr = "нет разрешения Bluetooth";
        } catch (Exception e) { lastErr = String.valueOf(e.getMessage()); }
    }

    private final BluetoothGattCallback cb = new BluetoothGattCallback() {
        @Override
        public void onConnectionStateChange(BluetoothGatt g, int status, int state) {
            if (gatt != null && g != gatt) return; /* запоздалый ответ закрытой связи */
            try {
                if (state == BluetoothProfile.STATE_CONNECTED) { connected = true; g.discoverServices(); show("Пульс с браслета: на связи"); }
                else if (state == BluetoothProfile.STATE_DISCONNECTED) { if (connected) downSince = System.currentTimeMillis(); connected = false; show("Пульс с браслета: жду браслет"); }
            } catch (SecurityException e) { lastErr = "нет разрешения Bluetooth"; }
        }

        @Override
        public void onServicesDiscovered(BluetoothGatt g, int status) {
            try {
                if (!enable(g)) { lastErr = "браслет не передаёт пульс"; show("Пульс с браслета: включи передачу пульса на браслете"); return; }
                lastErr = "";
            } catch (SecurityException e) { lastErr = "нет разрешения Bluetooth"; }
        }

        @Override
        public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic c) {
            byte[] v = c.getValue();
            if (v == null || v.length < 2) return;
            int bpm = (v[0] & 1) == 1 && v.length >= 3 ? ((v[1] & 0xff) | ((v[2] & 0xff) << 8)) : (v[1] & 0xff);
            if (bpm < 25 || bpm > 240) return;
            long now = System.currentTimeMillis();
            lastBpm = bpm; lastAt = now;
            if (now - lastSaved >= 60000) { lastSaved = now; append(now / 1000, bpm); show("Пульс с браслета: " + bpm + " уд/мин"); }
        }
    };

    private void append(long sec, int bpm) {
        synchronized (LOCK) {
            try {
                File f = new File(getFilesDir(), FILE);
                /* около 20 суток замеров: дальше не пишем, но сообщаем об этом, а не молчим */
                if (!HrBgFile.append(f, sec, bpm)) {
                    if (!full) { full = true; lastErr = "память пульса заполнена: открой NookFit, чтобы забрать замеры"; show("Пульс с браслета: открой NookFit, память заполнена"); }
                    return;
                }
            } catch (Exception e) { lastErr = "запись: " + e.getMessage(); }
        }
    }

    @Override
    public void onDestroy() {
        running = false;
        handler.removeCallbacks(watchdog);
        if (heard) try { unregisterReceiver(btState); } catch (Exception e) { /* уже снят */ }
        heard = false;
        drop();
        super.onDestroy();
    }
}
