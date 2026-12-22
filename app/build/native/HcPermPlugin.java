package com.rufat.podhod;

import android.content.Intent;
import android.os.Build;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Открывает в Health Connect сразу разрешения NookFit, а не общий экран со списком приложений. */
@CapacitorPlugin(name = "HcPerm")
public class HcPermPlugin extends Plugin {
    @PluginMethod
    public void open(PluginCall call) {
        /* Экран одного приложения есть только во встроенном Health Connect (Android 14+) */
        if (Build.VERSION.SDK_INT < 34) { call.reject("old android"); return; }
        try {
            Intent i = new Intent("android.health.connect.action.MANAGE_HEALTH_PERMISSIONS");
            i.putExtra(Intent.EXTRA_PACKAGE_NAME, getContext().getPackageName());
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("no screen", e);
        }
    }
}
