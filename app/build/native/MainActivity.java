package com.rufat.podhod;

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
        super.onCreate(savedInstanceState);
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
