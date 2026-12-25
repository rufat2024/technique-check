package com.rufat.podhod;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Кнопка «Вставить из буфера» в «Добавить по ссылке»: WebView читать буфер не даёт.
 * paste() → {text}: только ссылка или код комплекса, остальное содержимое буфера в приложение не попадает (тогда text пустой).
 */
@CapacitorPlugin(name = "NfLink")
public class NfLinkPlugin extends Plugin {
    @PluginMethod
    public void paste(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                ClipboardManager c = (ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
                ClipData d = c == null ? null : c.getPrimaryClip();
                CharSequence t = d == null || d.getItemCount() == 0 ? null : d.getItemAt(0).coerceToText(getContext());
                JSObject r = new JSObject();
                r.put("text", NfLogic.linkIn(t));
                call.resolve(r);
            } catch (Exception e) {
                call.reject("clipboard", e);
            }
        });
    }
}
