package com.rufat.podhod;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/**
 * Обновление приложения из самого приложения (сборка вне магазина).
 * Файл берётся только с адреса наших выпусков, сверяется по отпечатку SHA-256 с сервера и по подписи
 * с установленным приложением; саму установку подтверждает пользователь в окне Android.
 * В сборке для Google Play права REQUEST_INSTALL_PACKAGES нет, и модуль отвечает canInstall=false.
 */
@CapacitorPlugin(name = "NfUpdate")
public class NfUpdatePlugin extends Plugin {
    static final String PERM = "android.permission.REQUEST_INSTALL_PACKAGES";
    private volatile boolean stop;
    private volatile Thread job;

    private File file() {
        File d = new File(getContext().getCacheDir(), "upd");
        d.mkdirs();
        return new File(d, "nookfit.apk");
    }

    private boolean declared() {
        try {
            PackageInfo pi = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), PackageManager.GET_PERMISSIONS);
            return pi.requestedPermissions != null && Arrays.asList(pi.requestedPermissions).contains(PERM);
        } catch (Exception e) { return false; }
    }

    private String installer() {
        try {
            PackageManager pm = getContext().getPackageManager();
            String n = Build.VERSION.SDK_INT >= 30 ? pm.getInstallSourceInfo(getContext().getPackageName()).getInstallingPackageName() : pm.getInstallerPackageName(getContext().getPackageName());
            return n == null ? "" : n;
        } catch (Exception e) { return ""; }
    }

    private Set<String> certs(PackageInfo pi) throws Exception {
        Set<String> out = new HashSet<>();
        if (pi == null) return out;
        Signature[] sg = null;
        if (Build.VERSION.SDK_INT >= 28 && pi.signingInfo != null) {
            sg = pi.signingInfo.hasMultipleSigners() ? pi.signingInfo.getApkContentsSigners() : pi.signingInfo.getSigningCertificateHistory();
        }
        if (sg == null || sg.length == 0) sg = pi.signatures; /* Android 8 и файл на Android 9–10 */
        if (sg == null) return out;
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        for (Signature s : sg) out.add(NfUpd.hex(md.digest(s.toByteArray())));
        return out;
    }

    /** Скачанный файл: тот же пакет, та же подпись, номер сборки не ниже установленного. */
    private String check(File f) {
        try {
            PackageManager pm = getContext().getPackageManager();
            int fl = NfUpd.signFlags(Build.VERSION.SDK_INT, PackageManager.GET_SIGNATURES, PackageManager.GET_SIGNING_CERTIFICATES);
            PackageInfo a = pm.getPackageArchiveInfo(f.getAbsolutePath(), fl);
            PackageInfo me = pm.getPackageInfo(getContext().getPackageName(), fl);
            if (a == null) return "broken";
            if (!getContext().getPackageName().equals(a.packageName)) return "package";
            Set<String> ca = certs(a), cm = certs(me);
            if (ca.isEmpty() || cm.isEmpty()) return "sign";
            boolean same = false;
            for (String c : ca) if (cm.contains(c)) same = true;
            if (!same) return "sign";
            long va = Build.VERSION.SDK_INT >= 28 ? a.getLongVersionCode() : a.versionCode, vm = Build.VERSION.SDK_INT >= 28 ? me.getLongVersionCode() : me.versionCode;
            if (va < vm) return "older";
            return null;
        } catch (Exception e) { return "broken"; }
    }

    @PluginMethod
    public void info(PluginCall call) {
        JSObject r = new JSObject();
        boolean d = declared();
        r.put("canInstall", d);
        r.put("store", "com.android.vending".equals(installer()));
        r.put("allowed", d && (Build.VERSION.SDK_INT < 26 || getContext().getPackageManager().canRequestPackageInstalls()));
        call.resolve(r);
    }

    @PluginMethod
    public void get(PluginCall call) {
        final String url = call.getString("url"), sha = call.getString("sha256", "");
        if (!declared()) { call.reject("store"); return; }
        if (!NfUpd.urlOk(url) || !NfUpd.shaOk(sha)) { call.reject("url"); return; }
        if (job != null) { call.reject("busy"); return; }
        stop = false;
        job = new Thread(() -> {
            File f = file();
            HttpURLConnection c = null;
            JSObject r = null;
            String err = null;
            try {
                f.delete();
                c = (HttpURLConnection) new URL(url).openConnection();
                c.setConnectTimeout(20000);
                c.setReadTimeout(30000);
                c.setInstanceFollowRedirects(true);
                if (c.getResponseCode() != 200) throw new Exception("http");
                /* если сайт переадресует, адрес обязан остаться https */
                if (!"https".equals(c.getURL().getProtocol())) throw new Exception("url");
                long total = c.getContentLengthLong(), done = 0, last = 0;
                if (!NfUpd.roomOk(total, f.getParentFile().getUsableSpace())) throw new Exception("space");
                MessageDigest md = MessageDigest.getInstance("SHA-256");
                try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(f)) {
                    byte[] buf = new byte[65536];
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        if (stop) throw new Exception("cancel");
                        out.write(buf, 0, n);
                        md.update(buf, 0, n);
                        done += n;
                        if (done - last > 400000) {
                            last = done;
                            JSObject p = new JSObject();
                            p.put("done", done);
                            p.put("total", total);
                            notifyListeners("progress", p);
                        }
                    }
                }
                if (!NfUpd.hex(md.digest()).equals(sha)) throw new Exception("hash");
                String bad = check(f);
                if (bad != null) throw new Exception(bad);
                r = new JSObject();
                r.put("size", done);
            } catch (Exception e) {
                f.delete();
                r = null;
                /* отменили, пока сервер молчал: это отмена, а не «нет связи» */
                err = stop ? "cancel" : NfUpd.errCode(e.getMessage());
            } finally {
                if (c != null) c.disconnect();
                job = null;
            }
            /* отвечаем последним: приложение сразу просит запасной адрес, и к этому времени место уже свободно */
            if (r != null) call.resolve(r); else call.reject(err == null ? "net" : err);
        });
        job.start();
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        stop = true;
        call.resolve();
    }

    /** Открывает окно установки Android. Если установка из NookFit ещё не разрешена, открывает это разрешение. */
    @PluginMethod
    public void install(PluginCall call) {
        try {
            File f = file();
            if (!f.exists() || check(f) != null) { f.delete(); call.reject("nofile"); return; }
            if (Build.VERSION.SDK_INT >= 26 && !getContext().getPackageManager().canRequestPackageInstalls()) {
                Intent s = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
                s.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(s);
                call.reject("perm");
                return;
            }
            Uri u = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(u, "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("fail", e);
        }
    }

    /** Есть ли уже скачанный и проверенный файл (чтобы не качать второй раз). */
    @PluginMethod
    public void ready(PluginCall call) {
        JSObject r = new JSObject();
        File f = file();
        boolean ok = f.exists() && check(f) == null;
        long code = 0;
        if (ok) try {
            PackageInfo a = getContext().getPackageManager().getPackageArchiveInfo(f.getAbsolutePath(), 0);
            code = Build.VERSION.SDK_INT >= 28 ? a.getLongVersionCode() : a.versionCode;
        } catch (Exception e) { ok = false; }
        r.put("ok", ok);
        r.put("code", code);
        call.resolve(r);
    }

    @PluginMethod
    public void clean(PluginCall call) {
        file().delete();
        call.resolve();
    }
}
