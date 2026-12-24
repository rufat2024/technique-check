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
import java.io.File;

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

    /**
     * Отдаёт пакет накопленных замеров [[сек, уд], ...] и номер «upto». Файл не очищается:
     * приложение вызывает ack({upto}) после того, как сохранило замеры. Если оно упадёт раньше, те же замеры придут снова
     * (повторы по минуте приложение отбрасывает).
     */
    @PluginMethod
    public void take(PluginCall call) {
        JSArray out = new JSArray();
        HrBgFile.Batch b;
        synchronized (HrBgService.LOCK) {
            try { b = HrBgFile.read(new File(getContext().getFilesDir(), HrBgService.FILE), NfLogic.num(call.getData().opt("max"), 5000)); }
            catch (Exception e) { call.reject(String.valueOf(e.getMessage())); return; }
        }
        try { for (long[] x : b.rows) { JSArray row = new JSArray(); row.put(x[0]); row.put((int) x[1]); out.put(row); } } catch (Exception e) { call.reject(String.valueOf(e.getMessage())); return; }
        JSObject r = new JSObject();
        r.put("samples", out);
        r.put("upto", b.upto);
        r.put("more", b.more);
        r.put("full", HrBgService.full);
        call.resolve(r);
    }

    /** Приложение сохранило пакет: убрать его из файла (дописанное после выдачи остаётся). */
    @PluginMethod
    public void ack(PluginCall call) {
        /* не getLong: он не берёт маленькие числа, подтверждение отклонялось и файл рос без конца */
        Long upto = NfLogic.num(call.getData().opt("upto"));
        if (upto == null) { call.reject("нет upto"); return; }
        synchronized (HrBgService.LOCK) {
            try { HrBgFile.drop(new File(getContext().getFilesDir(), HrBgService.FILE), upto); HrBgService.full = false; }
            catch (Exception e) { call.reject(String.valueOf(e.getMessage())); return; }
        }
        call.resolve();
    }
}
