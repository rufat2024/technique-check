package com.rufat.podhod;

import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Point;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.hardware.display.DisplayManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.text.TextUtils;
import android.util.TypedValue;
import android.view.Display;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.LinearLayout;
import android.widget.TextView;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;

/** Плавающее окно тренировки с настраиваемой прозрачностью (нужно разрешение «поверх других приложений»).
 *  Показывается, когда приложение ушло с экрана во время тренировки; нажатие возвращает в приложение. */
@CapacitorPlugin(name = "Float")
public class FloatPlugin extends Plugin {
    private boolean want = false, light = true, shown = false;
    private String ex = "", title = "", big = "", sub = "", hr = "";
    private String mode = "text"; /* text | down | up | plan */
    private long[] ends = new long[0]; private String[] names = new String[0]; private String over = ""; private long from = 0, hrAt = 0;
    private long ts = 0; private float alpha = 0.85f;
    private LinearLayout box; private TextView vEx, vT, vBig, vSub;
    private WindowManager.LayoutParams lp;
    private int px = -1, py = -1;
    private final Handler h = new Handler(Looper.getMainLooper());
    private final Runnable tick = new Runnable() { public void run() { if (shown) { paint(); place(); h.postDelayed(this, 500); } } };

    private boolean can() { return Build.VERSION.SDK_INT >= 26 && Settings.canDrawOverlays(getContext()); }
    private int dp(float v) { return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getContext().getResources().getDisplayMetrics()); }

    @PluginMethod
    public void perm(PluginCall call) { JSObject r = new JSObject(); r.put("ok", can()); call.resolve(r); }

    @PluginMethod
    public void ask(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); getContext().startActivity(i);
        } catch (Exception e) { }
        call.resolve();
    }

    /** Состояние от приложения: что показывать, когда оно уйдёт с экрана. */
    @PluginMethod
    public void state(PluginCall call) {
        want = Boolean.TRUE.equals(call.getBoolean("on", false));
        ex = call.getString("ex", ""); title = call.getString("t", ""); big = call.getString("big", ""); sub = call.getString("sub", "");
        hr = call.getString("hr", ""); mode = call.getString("mode", "text");
        ts = NfLogic.num(call.getData().opt("ts"), 0L); /* время в мс приходит как Long, getDouble его не берёт */
        hrAt = NfLogic.num(call.getData().opt("hrAt"), 0L); from = NfLogic.num(call.getData().opt("from"), 0L); over = call.getString("over", "");
        JSONArray E = call.getData().optJSONArray("ends"), N = call.getData().optJSONArray("names"); int k = E == null ? 0 : Math.min(E.length(), 500);
        long[] e2 = new long[k]; String[] n2 = new String[k]; for (int i = 0; i < k; i++) { e2[i] = NfLogic.num(E.opt(i), 0L); n2[i] = N == null ? "" : N.optString(i, ""); }
        ends = e2; names = n2;
        Double a = call.getDouble("alpha", 0.85); alpha = a == null ? 0.85f : Math.max(0.2f, Math.min(1f, a.floatValue()));
        light = !Boolean.FALSE.equals(call.getBoolean("light", true));
        h.post(() -> { if (!want) hide(); else if (shown) { style(); paint(); } });
        call.resolve();
    }

    @Override protected void handleOnStop() { super.handleOnStop(); h.post(() -> { if (want && can()) show(); }); }
    @Override protected void handleOnResume() { super.handleOnResume(); h.post(this::hide); }
    @Override protected void handleOnDestroy() { h.post(this::hide); super.handleOnDestroy(); }

    private TextView tv(float sp, boolean bold) {
        TextView t = new TextView(getContext()); t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD); t.setSingleLine(true); t.setEllipsize(TextUtils.TruncateAt.END); t.setGravity(Gravity.CENTER);
        return t;
    }

    private void style() {
        if (box == null) return;
        GradientDrawable g = new GradientDrawable(); g.setCornerRadius(dp(18));
        g.setColor(light ? Color.rgb(244, 246, 252) : Color.rgb(24, 26, 34)); g.setStroke(dp(1), light ? Color.rgb(214, 220, 238) : Color.rgb(54, 58, 72));
        box.setBackground(g);
        int tx = light ? Color.rgb(22, 24, 32) : Color.WHITE, mut = light ? Color.rgb(110, 116, 134) : Color.rgb(160, 166, 184);
        vEx.setTextColor(tx); vBig.setTextColor(tx); vT.setTextColor(mut); vSub.setTextColor(mut);
        if (lp != null && shown) { lp.alpha = alpha; try { wm().updateViewLayout(box, lp); } catch (Exception e) { } }
    }

    private void paint() {
        if (box == null) return;
        String b = big, t = title, u = sub; long now = System.currentTimeMillis();
        if ("down".equals(mode) && ts > 0) b = NfLogic.clock((ts - now + 999) / 1000); else if ("up".equals(mode) && ts > 0) b = NfLogic.clock((now - ts) / 1000);
        else if ("plan".equals(mode) && ends.length > 0) { String[] r = NfLogic.plan(now, ends, names, sub, over, from); t = r[0]; b = r[1]; u = r[2]; }
        /* пульс приходит от страницы: уснула она — старое число не показываем */
        String p = hrAt > 0 && now - hrAt > 40000 ? "" : hr;
        vEx.setText(ex); vEx.setVisibility(ex.isEmpty() ? View.GONE : View.VISIBLE);
        vT.setText(t); vBig.setText(p.isEmpty() ? b : b + " ❤ " + p); vSub.setText(u); vSub.setVisibility(u.isEmpty() ? View.GONE : View.VISIBLE);
    }

    private WindowManager wm() { return (WindowManager) getContext().getSystemService(Context.WINDOW_SERVICE); }

    /* размер экрана с учётом поворота: спрашиваем сам экран, потому что у свёрнутого приложения размеры старые */
    private Point screen() {
        Point p = new Point();
        try { ((DisplayManager) getContext().getSystemService(Context.DISPLAY_SERVICE)).getDisplay(Display.DEFAULT_DISPLAY).getRealSize(p); } catch (Exception e) { }
        if (p.x <= 0 || p.y <= 0) { p.x = getContext().getResources().getDisplayMetrics().widthPixels; p.y = getContext().getResources().getDisplayMetrics().heightPixels; }
        return p;
    }

    /** Держит окно целиком на экране. px и py помнят, куда его поставил человек: после обратного поворота оно вернётся туда же. */
    private boolean fit() {
        Point s = screen(); int w = box.getWidth() > 0 ? box.getWidth() : dp(190), t = box.getHeight() > 0 ? box.getHeight() : dp(110);
        int x = NfLogic.inside(px >= 0 ? px : dp(16), w, s.x), y = NfLogic.inside(py >= 0 ? py : dp(90), t, s.y);
        if (x == lp.x && y == lp.y) return false;
        lp.x = x; lp.y = y; return true;
    }

    private void place() { if (box != null && lp != null && shown && fit()) try { wm().updateViewLayout(box, lp); } catch (Exception e) { } }

    private void show() {
        if (shown) return;
        try {
            if (box == null) {
                box = new LinearLayout(getContext()); box.setOrientation(LinearLayout.VERTICAL); box.setGravity(Gravity.CENTER); box.setPadding(dp(14), dp(10), dp(14), dp(10));
                vEx = tv(14, true); vT = tv(12, false); vBig = tv(30, true); vSub = tv(11, false);
                /* ширина по содержимому: длинный таймер с пульсом виден целиком, длинные названия по-прежнему обрезаются */
                box.setMinimumWidth(dp(190)); vEx.setMaxWidth(dp(162)); vT.setMaxWidth(dp(162)); vSub.setMaxWidth(dp(162));
                box.addView(vEx); box.addView(vT); box.addView(vBig); box.addView(vSub);
                /* доступность: обычное нажатие (и TalkBack) открывает тренировку, перетаскивание пальцем остаётся */
                box.setContentDescription("Тренировка");
                box.setClickable(true);
                box.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { open(); } });
                box.setOnTouchListener(new View.OnTouchListener() {
                    float x0, y0; int lx, ly; boolean moved;
                    public boolean onTouch(View v, MotionEvent e) {
                        switch (e.getAction()) {
                            case MotionEvent.ACTION_DOWN: x0 = e.getRawX(); y0 = e.getRawY(); lx = lp.x; ly = lp.y; moved = false; return true;
                            case MotionEvent.ACTION_MOVE:
                                float dx = e.getRawX() - x0, dy = e.getRawY() - y0;
                                if (Math.abs(dx) > dp(6) || Math.abs(dy) > dp(6)) moved = true;
                                if (moved) { px = Math.max(0, lx + (int) dx); py = Math.max(0, ly + (int) dy); fit(); px = lp.x; py = lp.y; try { wm().updateViewLayout(box, lp); } catch (Exception ex) { } }
                                return true;
                            case MotionEvent.ACTION_UP: if (!moved) v.performClick(); return true;
                        }
                        return false;
                    }
                });
            }
            lp = new WindowManager.LayoutParams(WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS, PixelFormat.TRANSLUCENT);
            lp.gravity = Gravity.TOP | Gravity.START; fit(); lp.alpha = alpha;
            style(); paint(); wm().addView(box, lp); shown = true; h.removeCallbacks(tick); h.postDelayed(tick, 500);
        } catch (Exception e) { shown = false; }
    }

    private void hide() {
        h.removeCallbacks(tick);
        if (!shown) return; shown = false;
        try { wm().removeView(box); } catch (Exception e) { }
    }

    private void open() {
        try {
            Intent i = getContext().getPackageManager().getLaunchIntentForPackage(getContext().getPackageName());
            if (i != null) { i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT | Intent.FLAG_ACTIVITY_SINGLE_TOP); getContext().startActivity(i); }
        } catch (Exception e) { }
    }
}
