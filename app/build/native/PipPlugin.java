package com.rufat.podhod;

import android.app.Activity;
import android.app.PictureInPictureParams;
import android.content.pm.PackageManager;
import android.os.Build;
import android.util.Rational;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Маленькое окно тренировки поверх других приложений («картинка в картинке»). */
@CapacitorPlugin(name = "Pip")
public class PipPlugin extends Plugin {
    static volatile boolean want = false;
    static volatile boolean own = false; /* приложение само открыло камеру, выбор файла, вход или запрос доступа: в мини-окно не уходим */

    /* на Android 12+ система уходит в мини-окно сама, поэтому на время своих окон это выключаем и там */
    static void own(Activity a, boolean on) {
        if (own == on) return;
        own = on;
        if (want && Build.VERSION.SDK_INT >= 31) try { a.setPictureInPictureParams(params(!on)); } catch (Exception e) { }
    }

    static PictureInPictureParams params(boolean auto) {
        PictureInPictureParams.Builder b = new PictureInPictureParams.Builder().setAspectRatio(new Rational(16, 10));
        if (Build.VERSION.SDK_INT >= 31) b.setAutoEnterEnabled(auto);
        return b.build();
    }

    private boolean supported() {
        return Build.VERSION.SDK_INT >= 26 && getContext().getPackageManager().hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE);
    }

    @PluginMethod
    public void set(PluginCall call) {
        want = Boolean.TRUE.equals(call.getBoolean("on", false));
        final boolean ok = supported();
        if (ok) getActivity().runOnUiThread(() -> { try { getActivity().setPictureInPictureParams(params(want && !own)); } catch (Exception e) { } });
        JSObject r = new JSObject(); r.put("supported", ok); r.put("on", want); call.resolve(r);
    }

    @PluginMethod
    public void enter(PluginCall call) {
        if (!supported()) { JSObject r = new JSObject(); r.put("ok", false); call.resolve(r); return; }
        getActivity().runOnUiThread(() -> {
            boolean ok = false; String err = "";
            try { ok = getActivity().enterPictureInPictureMode(params(want)); } catch (Exception e) { err = String.valueOf(e.getMessage()); }
            JSObject r = new JSObject(); r.put("ok", ok); r.put("err", err); call.resolve(r);
        });
    }
}
