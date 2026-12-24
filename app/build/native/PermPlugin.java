package com.rufat.podhod;

import android.Manifest;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * Доступы телефона одним местом: камера, микрофон, уведомления, устройства рядом (Bluetooth).
 * check: состояние каждого ("granted", "prompt" или "denied"); ask: запрос одного; settings: экран приложения в настройках.
 */
@CapacitorPlugin(name = "Perm", permissions = {
    @Permission(alias = "cam", strings = { Manifest.permission.CAMERA }),
    @Permission(alias = "mic", strings = { Manifest.permission.RECORD_AUDIO }),
    @Permission(alias = "ntf", strings = { "android.permission.POST_NOTIFICATIONS" }),
    /* на Android 12+ поиск устройств требует ещё и местоположение (точное Android даёт только вместе с примерным) */
    @Permission(alias = "bt", strings = { "android.permission.BLUETOOTH_SCAN", "android.permission.BLUETOOTH_CONNECT", Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION }),
    @Permission(alias = "near", strings = { "android.permission.BLUETOOTH_SCAN", "android.permission.BLUETOOTH_CONNECT" }),
    @Permission(alias = "loc", strings = { Manifest.permission.ACCESS_FINE_LOCATION })
})
public class PermPlugin extends Plugin {
    static final String[] KEYS = { "cam", "mic", "ntf", "bt" };

    /* до Android 12 поиск Bluetooth шёл по разрешению на местоположение */
    private String alias(String k) {
        return "bt".equals(k) && Build.VERSION.SDK_INT < 31 ? "loc" : k;
    }

    private String state(String k) {
        if ("ntf".equals(k)) {
            if (NotificationManagerCompat.from(getContext()).areNotificationsEnabled()) return "granted";
            /* до Android 13 запроса нет: уведомления выключены в настройках телефона */
            if (Build.VERSION.SDK_INT < 33) return "denied";
        }
        PermissionState s = getPermissionState(alias(k));
        if (s == PermissionState.GRANTED) return "granted";
        if (s == PermissionState.DENIED) return "denied";
        return "prompt";
    }

    private JSObject all() {
        JSObject o = new JSObject();
        for (String k : KEYS) o.put(k, state(k));
        /* чего не хватает для Bluetooth: приложение называет в подсказке именно эти пункты настроек */
        String miss = "";
        if (Build.VERSION.SDK_INT >= 31 && getPermissionState("near") != PermissionState.GRANTED) miss = "near";
        if (getPermissionState("loc") != PermissionState.GRANTED) miss += miss.isEmpty() ? "loc" : ",loc";
        o.put("btMiss", miss);
        return o;
    }

    @PluginMethod
    public void check(PluginCall call) {
        call.resolve(all());
    }

    @PluginMethod
    public void ask(PluginCall call) {
        String k = call.getString("name", "");
        boolean known = false;
        for (String q : KEYS) if (q.equals(k)) known = true;
        if (!known) { call.reject("unknown name"); return; }
        if ("granted".equals(state(k)) || ("ntf".equals(k) && Build.VERSION.SDK_INT < 33)) { call.resolve(all()); return; }
        requestPermissionForAlias(alias(k), call, "asked");
    }

    @PermissionCallback
    private void asked(PluginCall call) {
        call.resolve(all());
    }

    @PluginMethod
    public void settings(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getContext().getPackageName(), null));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("no screen", e);
        }
    }
}
