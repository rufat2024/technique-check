package com.rufat.podhod;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Виджет «NookFit сегодня»: плитки дня и кнопки быстрого добавления. Цифры присылает приложение (NfWidgetPlugin). */
public class NfWidget extends AppWidgetProvider {
    static final String ACT_WATER = "com.rufat.podhod.NF_WATER";
    static final String EXTRA = "nf_quick";

    static SharedPreferences sp(Context c) { return c.getSharedPreferences("nf_widget", Context.MODE_PRIVATE); }
    static String today() { return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date()); }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) m.updateAppWidget(id, views(c));
    }

    @Override
    public void onReceive(Context c, Intent i) {
        super.onReceive(c, i);
        if (i != null && ACT_WATER.equals(i.getAction())) {
            SharedPreferences p = sp(c);
            int step = p.getInt("step", 250);
            p.edit().putString("pend", NfPend.add(p.getString("pend", ""), today(), step)).apply();
            refresh(c);
        }
    }

    static void refresh(Context c) {
        try {
            AppWidgetManager m = AppWidgetManager.getInstance(c);
            int[] ids = m.getAppWidgetIds(new ComponentName(c, NfWidget.class));
            if (ids == null || ids.length == 0) return;
            RemoteViews v = views(c);
            for (int id : ids) m.updateAppWidget(id, v);
        } catch (Exception e) { }
    }

    private static PendingIntent open(Context c, String action, int code) {
        Intent i = new Intent(c, MainActivity.class);
        i.setAction("com.rufat.podhod.NF_OPEN." + action);
        i.putExtra(EXTRA, action);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static int pct(int v, int g) { return g > 0 ? Math.max(0, Math.min(100, Math.round(v * 100f / g))) : 0; }

    static RemoteViews views(Context c) {
        SharedPreferences p = sp(c);
        String d = today();
        boolean fresh = d.equals(p.getString("date", ""));
        int steps = fresh ? p.getInt("steps", 0) : 0, sg = p.getInt("stepsGoal", 0);
        int kcal = fresh ? p.getInt("kcal", 0) : 0, kg = p.getInt("kcalGoal", 0);
        int water = (fresh ? p.getInt("water", 0) : 0) + NfPend.forDate(p.getString("pend", ""), d), wg = p.getInt("waterGoal", 0);
        String wo = fresh ? p.getString("wo", "") : "";
        boolean woDone = fresh && p.getBoolean("woDone", false);
        int step = p.getInt("step", 250);

        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.nf_widget);
        v.setTextViewText(R.id.nfw_steps, NfPend.num(steps));
        v.setTextViewText(R.id.nfw_steps_g, sg > 0 ? "из " + NfPend.num(sg) : "шагов");
        v.setProgressBar(R.id.nfw_steps_p, 100, pct(steps, sg), false);
        v.setTextViewText(R.id.nfw_kcal, NfPend.num(kcal));
        v.setTextViewText(R.id.nfw_kcal_g, kg > 0 ? "из " + NfPend.num(kg) + " ккал" : "ккал");
        v.setProgressBar(R.id.nfw_kcal_p, 100, pct(kcal, kg), false);
        v.setTextViewText(R.id.nfw_water, NfPend.litres(water));
        v.setTextViewText(R.id.nfw_water_g, wg > 0 ? "из " + NfPend.litres(wg) : "воды");
        v.setProgressBar(R.id.nfw_water_p, 100, pct(water, wg), false);
        v.setTextViewText(R.id.nfw_wo, woDone ? "✓" : (wo == null || wo.isEmpty() ? "—" : "▶"));
        v.setTextViewText(R.id.nfw_wo_g, woDone ? "сделана" : (wo == null || wo.isEmpty() ? "открой" : wo));
        v.setProgressBar(R.id.nfw_wo_p, 100, woDone ? 100 : 0, false);
        v.setTextViewText(R.id.nfw_b_water, "💧 +" + step);

        v.setOnClickPendingIntent(R.id.nfw_tiles, open(c, "open", 10));
        v.setOnClickPendingIntent(R.id.nfw_t_wo, open(c, "wo", 11));
        v.setOnClickPendingIntent(R.id.nfw_b_food, open(c, "food", 12));
        v.setOnClickPendingIntent(R.id.nfw_b_weight, open(c, "weight", 13));
        v.setOnClickPendingIntent(R.id.nfw_b_plus, open(c, "plus", 14));
        Intent w = new Intent(c, NfWidget.class);
        w.setAction(ACT_WATER);
        v.setOnClickPendingIntent(R.id.nfw_b_water, PendingIntent.getBroadcast(c, 15, w, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        return v;
    }
}
