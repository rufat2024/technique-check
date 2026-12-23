package com.rufat.podhod;

import android.content.Intent;
import android.content.res.Configuration;
import android.os.Build;
import android.os.Bundle;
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
        super.onCreate(savedInstanceState);
        nfQuick(getIntent());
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

    /* пользователь уходит в другое приложение во время тренировки: остаёмся маленьким окном */
    @Override
    public void onUserLeaveHint() {
        super.onUserLeaveHint();
        if (PipPlugin.want && Build.VERSION.SDK_INT >= 26) {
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
