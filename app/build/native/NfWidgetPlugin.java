package com.rufat.podhod;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Map;

/** Связь приложения с виджетом: set — цифры дня, take — вода и действия, нажатые на виджете. */
@CapacitorPlugin(name = "NfWidget")
public class NfWidgetPlugin extends Plugin {
    /* калории бывают дробными, getInt на них отдаёт 0 */
    private static int n(PluginCall call, String k, int def) { return NfLogic.num(call.getData().opt(k), def); }

    @PluginMethod
    public void set(PluginCall call) {
        Context c = getContext();
        SharedPreferences.Editor e = NfWidget.sp(c).edit();
        e.putString("date", call.getString("date", ""));
        e.putInt("steps", n(call, "steps", 0));
        e.putInt("stepsGoal", n(call, "stepsGoal", 0));
        e.putInt("kcal", n(call, "kcal", 0));
        e.putInt("kcalGoal", n(call, "kcalGoal", 0));
        e.putInt("water", n(call, "water", 0));
        e.putInt("waterGoal", n(call, "waterGoal", 0));
        e.putString("wo", call.getString("wo", ""));
        e.putBoolean("woDone", Boolean.TRUE.equals(call.getBoolean("woDone", false)));
        e.putInt("step", n(call, "step", 250));
        e.apply();
        NfWidget.refresh(c);
        call.resolve();
    }

    @PluginMethod
    public void take(PluginCall call) {
        Context c = getContext();
        SharedPreferences p = NfWidget.sp(c);
        JSArray pend = new JSArray();
        for (Map.Entry<String, Integer> en : NfPend.parse(p.getString("pend", "")).entrySet()) {
            JSObject o = new JSObject();
            o.put("d", en.getKey());
            o.put("ml", en.getValue());
            pend.put(o);
        }
        JSObject r = new JSObject();
        r.put("pend", pend);
        r.put("action", p.getString("action", ""));
        p.edit().remove("pend").remove("action").apply();
        call.resolve(r);
    }
}
