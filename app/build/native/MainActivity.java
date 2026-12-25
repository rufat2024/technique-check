package com.rufat.podhod;

import android.app.Activity;
import android.content.Intent;
import android.content.IntentSender;
import android.content.res.Configuration;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import androidx.core.app.ActivityCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AudioFocusPlugin.class);
        registerPlugin(HrBgPlugin.class);
        registerPlugin(PipPlugin.class);
        registerPlugin(FloatPlugin.class);
        registerPlugin(NfWidgetPlugin.class);
        registerPlugin(HcPermPlugin.class);
        registerPlugin(NfUpdatePlugin.class);
        registerPlugin(PermPlugin.class);
        registerPlugin(NfFilePlugin.class);
        registerPlugin(NfLinkPlugin.class);
        /* ссылка на комплекс, которую уже открывали: Capacitor читает её из Intent внутри super.onCreate, поэтому убираем до него */
        Intent l = getIntent();
        if (l != null && l.getData() != null && !NfLogic.quickFresh(savedInstanceState != null, l.getFlags())) l.setData(null);
        super.onCreate(savedInstanceState);
        /* Android восстановил экран или открыл его из недавних: в Intent лежит старое нажатие на виджете, второй раз его не выполняем */
        Intent i = getIntent();
        if (NfLogic.quickFresh(savedInstanceState != null, i == null ? 0 : i.getFlags())) nfQuick(i);
        /* запросы доступов идут через ActivityCompat: узнаём о них здесь, сам запрос выполняет Android как обычно */
        ActivityCompat.setPermissionCompatDelegate(new ActivityCompat.PermissionCompatDelegate() {
            @Override public boolean requestPermissions(Activity a, String[] p, int code) { if (a instanceof MainActivity) ((MainActivity) a).ownWindow(); return false; }
            @Override public boolean onActivityResult(Activity a, int code, int result, Intent data) { return false; }
        });
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        nfQuick(intent);
    }

    /* нажатие на виджете: запоминаем действие, приложение заберёт его через NfWidget.take() */
    private void nfQuick(Intent i) {
        try {
            String a = i == null ? null : i.getStringExtra(NfWidget.EXTRA);
            if (a == null || a.isEmpty()) return;
            i.removeExtra(NfWidget.EXTRA);
            NfWidget.sp(this).edit().putString("action", a).apply();
            if (getBridge() != null && getBridge().getWebView() != null)
                getBridge().getWebView().post(() -> getBridge().getWebView().evaluateJavascript("window.dispatchEvent(new CustomEvent('nfquick'))", null));
        } catch (Exception e) { }
    }

    /* своё окно (камера, выбор файла, вход, запрос доступа): отметка живёт до возврата, но не дольше 5 секунд, если окно не открылось */
    private final Handler ownH = new Handler(Looper.getMainLooper());
    private final Runnable ownEnd = () -> PipPlugin.own(this, false);

    private void ownWindow() {
        ownH.removeCallbacks(ownEnd);
        PipPlugin.own(this, true);
        ownH.postDelayed(ownEnd, 5000);
    }

    @Override
    public void onResume() {
        super.onResume();
        ownH.removeCallbacks(ownEnd);
        ownEnd.run();
    }

    @Override
    public void startActivityForResult(Intent intent, int requestCode, Bundle options) {
        if (intent != null && NfLogic.ownWindow(requestCode, intent.getComponent() != null ? intent.getComponent().getPackageName() : intent.getPackage(), getPackageName())) ownWindow();
        super.startActivityForResult(intent, requestCode, options);
    }

    /* окна сервисов Google (вход, сканер штрихкодов) */
    @Override
    public void startIntentSenderForResult(IntentSender s, int requestCode, Intent fill, int mask, int values, int extra, Bundle options) throws IntentSender.SendIntentException {
        ownWindow();
        super.startIntentSenderForResult(s, requestCode, fill, mask, values, extra, options);
    }

    /* пользователь уходит в другое приложение во время тренировки: остаёмся маленьким окном */
    @Override
    public void onUserLeaveHint() {
        super.onUserLeaveHint();
        if (PipPlugin.want && !PipPlugin.own && Build.VERSION.SDK_INT >= 26) {
            try { if (!isInPictureInPictureMode()) enterPictureInPictureMode(PipPlugin.params(true)); } catch (Exception e) { }
        }
    }

    @Override
    public void onPictureInPictureModeChanged(boolean in, Configuration cfg) {
        super.onPictureInPictureModeChanged(in, cfg);
        try {
            if (getBridge() != null && getBridge().getWebView() != null)
                getBridge().getWebView().post(() -> getBridge().getWebView().evaluateJavascript("window.dispatchEvent(new CustomEvent('pipmode',{detail:{on:" + in + "}}))", null));
        } catch (Exception e) { }
    }
}
