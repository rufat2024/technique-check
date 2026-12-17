package com.rufat.podhod;

import android.content.Context;
import android.content.Intent;
import android.os.Build;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileReader;

/** Управление фоновой записью пульса с браслета. */
@CapacitorPlugin(name = "HrBg")
public class HrBgPlugin extends Plugin {
    @PluginMethod
    public void start(PluginCall call) {
        String mac = call.getString("deviceId");
        if (mac == null || mac.isEmpty()) { call.reject("Нет устройства"); return; }
        try {
            Intent i = new Intent(getContext(), HrBgService.class).putExtra("mac", mac);
            if (Build.VERSION.SDK_INT >= 26) getContext().startForegroundService(i); else getContext().startService(i);
            call.resolve();
        } catch (Exception e) { call.reject(String.valueOf(e.getMessage())); }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getContext().getSharedPreferences(HrBgService.PREFS, Context.MODE_PRIVATE).edit().remove("mac").apply();
        getContext().stopService(new Intent(getContext(), HrBgService.class));
        call.resolve();
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject r = new JSObject();
        r.put("running", HrBgService.running);
        r.put("connected", HrBgService.connected);
        r.put("bpm", HrBgService.lastBpm);
        r.put("at", HrBgService.lastAt);
        r.put("err", HrBgService.lastErr);
        r.put("rearm", HrBgService.rearm);
        call.resolve(r);
    }

    /** Отдаёт накопленные замеры [[сек, уд], ...] и очищает файл. */
    @PluginMethod
    public void take(PluginCall call) {
        JSArray out = new JSArray();
        synchronized (HrBgService.LOCK) {
            try {
                File f = new File(getContext().getFilesDir(), HrBgService.FILE);
                if (f.exists()) {
                    BufferedReader br = new BufferedReader(new FileReader(f));
                    String line;
                    while ((line = br.readLine()) != null) {
                        String[] p = line.split(",");
                        if (p.length != 2) continue;
                        try { JSArray row = new JSArray(); row.put(Long.parseLong(p[0])); row.put(Integer.parseInt(p[1])); out.put(row); } catch (NumberFormatException e) { /* битая строка */ }
                    }
                    br.close();
                    f.delete();
                }
            } catch (Exception e) { call.reject(String.valueOf(e.getMessage())); return; }
        }
        JSObject r = new JSObject();
        r.put("samples", out);
        call.resolve(r);
    }
}
