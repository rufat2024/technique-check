package com.rufat.podhod;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.os.Handler;
import android.os.Looper;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Приглушает музыку и видео других приложений на время сигнала таймера. */
@CapacitorPlugin(name = "AudioFocus")
public class AudioFocusPlugin extends Plugin {
    private AudioFocusRequest req;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable release = this::abandon;

    private void abandon() {
        AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        if (am != null && req != null) am.abandonAudioFocusRequest(req);
        req = null;
    }

    @PluginMethod
    public void duck(PluginCall call) {
        int ms = NfLogic.num(call.getData().opt("ms"), 2500);
        boolean pause = call.getBoolean("pause", false);
        AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        handler.removeCallbacks(release);
        if (am != null && req == null) {
            AudioAttributes attrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();
            req = new AudioFocusRequest.Builder(pause ? AudioManager.AUDIOFOCUS_GAIN_TRANSIENT : AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                .setAudioAttributes(attrs)
                .setOnAudioFocusChangeListener(f -> {})
                .build();
            am.requestAudioFocus(req);
        }
        handler.postDelayed(release, ms);
        call.resolve();
    }

    @PluginMethod
    public void release(PluginCall call) {
        handler.removeCallbacks(release);
        abandon();
        call.resolve();
    }
}
