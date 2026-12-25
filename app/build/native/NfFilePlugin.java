package com.rufat.podhod;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.FileNotFoundException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;

/**
 * Выбор файла в системном окне документов. Обычный <input type="file"> в WebView предлагает вместе с файлами камеру.
 * pick({kind: "json"|"csv", multiple}) → {kind, cancelled, files: [{name, text} или {name, err: "big"|"read"}]}.
 * Отмена не ошибка. Отказ (reject) бывает только до открытия окна: "busy" (окно уже открыто) и "no picker".
 * Если Android выгрузил приложение, пока окно было открыто, ответ придёт событием appRestoredResult модуля App.
 * Разрешений не нужно: доступ к выбранному файлу даёт само окно.
 */
@CapacitorPlugin(name = "NfFile")
public class NfFilePlugin extends Plugin {
    private volatile boolean open;

    @PluginMethod
    public void pick(PluginCall call) {
        final Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("*/*");
        i.putExtra(Intent.EXTRA_MIME_TYPES, NfDoc.mimes(call.getString("kind", "json")));
        i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, Boolean.TRUE.equals(call.getBoolean("multiple", false)));
        getActivity().runOnUiThread(() -> {
            if (open) { call.reject("busy"); return; }
            open = true;
            try {
                startActivityForResult(call, i, "picked");
            } catch (Exception e) {
                open = false;
                call.reject("no picker", e);
            }
        });
    }

    @ActivityCallback
    private void picked(PluginCall call, ActivityResult result) {
        open = false;
        if (call == null) return; /* экран восстановлен, а сам вызов не сохранился: отвечать некому */
        final List<Uri> list = uris(result);
        if (list.isEmpty()) { call.resolve(answer(call, new JSArray(), true)); return; }
        /* файл может лежать в облаке и читаться долго */
        new Thread(() -> {
            try {
                JSArray files = new JSArray();
                int left = NfDoc.MAX;
                for (Uri u : list) left -= add(files, u, left);
                call.resolve(answer(call, files, false));
            } catch (OutOfMemoryError e) {
                JSArray files = new JSArray();
                for (Uri u : list) files.put(new JSObject().put("name", NfDoc.name(null, u.getLastPathSegment())).put("err", "big"));
                call.resolve(answer(call, files, false));
            }
        }).start();
    }

    private static JSObject answer(PluginCall call, JSArray files, boolean cancelled) {
        return new JSObject().put("kind", call.getString("kind", "json")).put("cancelled", cancelled).put("files", files);
    }

    /* несколько файлов приходят в ClipData, один в data */
    private static List<Uri> uris(ActivityResult result) {
        List<Uri> out = new ArrayList<>();
        Intent d = result == null || result.getResultCode() != Activity.RESULT_OK ? null : result.getData();
        if (d == null) return out;
        ClipData c = d.getClipData();
        for (int k = 0; c != null && k < c.getItemCount(); k++) {
            Uri u = c.getItemAt(k).getUri();
            if (u != null && !out.contains(u)) out.add(u);
        }
        if (out.isEmpty() && d.getData() != null) out.add(d.getData());
        return out;
    }

    /** Читает файл в ответ и возвращает, сколько байт он занял. Недоступный файл не мешает остальным. */
    private int add(JSArray files, Uri u, int left) {
        String shown = null;
        long size = 0;
        try (Cursor c = getContext().getContentResolver().query(u, null, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                int n = c.getColumnIndex(OpenableColumns.DISPLAY_NAME), s = c.getColumnIndex(OpenableColumns.SIZE);
                if (n >= 0) shown = c.getString(n);
                if (s >= 0 && !c.isNull(s)) size = c.getLong(s);
            }
        } catch (Exception e) { /* без имени файл всё равно можно прочитать */ }
        JSObject o = new JSObject().put("name", NfDoc.name(shown, u.getLastPathSegment()));
        int used = 0;
        try (InputStream in = getContext().getContentResolver().openInputStream(u)) {
            if (in == null) throw new FileNotFoundException();
            byte[] b = NfDoc.read(in, size, left);
            if (b == null) o.put("err", "big");
            else { o.put("text", NfDoc.text(b)); used = b.length; }
        } catch (Exception e) { /* доступ отозван, файл удалён, облако без сети */
            o.put("err", "read");
        }
        files.put(o);
        return used;
    }
}
