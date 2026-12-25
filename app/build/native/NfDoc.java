package com.rufat.podhod;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/** Правила выбора файла (копия, таблицы пульса) без Android-зависимостей, чтобы проверялись обычными JUnit-тестами. */
public final class NfDoc {
    /* предел на одно сообщение: текст уходит в приложение целиком и по дороге занимает в памяти в несколько раз больше. Файлы, которые вместе в него не влезли, отдаются потом по одному */
    static final int MAX = 16 * 1024 * 1024;

    private NfDoc() {}

    /** Виды файлов, которые можно выбрать. После пересылки через мессенджер .json и .csv часто приходят как простой текст или «неизвестный файл». */
    public static String[] mimes(String kind) {
        if ("csv".equals(kind) || "table".equals(kind)) return new String[] { "text/*", "text/csv", "text/comma-separated-values", "application/csv", "application/vnd.ms-excel", "application/octet-stream" };
        return new String[] { "application/json", "text/*", "application/octet-stream" };
    }

    /** Весь файл, если он не больше left байт, иначе null. size: размер по словам хранилища; он бывает пустым и неверным, поэтому считаем и сами. */
    public static byte[] read(InputStream in, long size, int left) throws IOException {
        if (size > left) return null;
        ByteArrayOutputStream out = new ByteArrayOutputStream(size > 0 ? (int) size : 65536);
        byte[] buf = new byte[65536];
        int n;
        while ((n = in.read(buf)) >= 0) {
            if (n > left - out.size()) return null;
            out.write(buf, 0, n);
        }
        return out.toByteArray();
    }

    /** Текст в UTF-8 без метки в начале файла: так же его читает и страница. Таблицы из Excel бывают в UTF-16, у них своя метка. */
    public static String text(byte[] b) {
        if (b.length >= 2 && (b[0] & 255) == 0xFF && (b[1] & 255) == 0xFE) return new String(b, 2, b.length - 2, StandardCharsets.UTF_16LE);
        if (b.length >= 2 && (b[0] & 255) == 0xFE && (b[1] & 255) == 0xFF) return new String(b, 2, b.length - 2, StandardCharsets.UTF_16BE);
        int from = b.length >= 3 && (b[0] & 255) == 0xEF && (b[1] & 255) == 0xBB && (b[2] & 255) == 0xBF ? 3 : 0;
        return new String(b, from, b.length - from, StandardCharsets.UTF_8);
    }

    /** Имя для человека: от хранилища, иначе конец адреса («primary:Download/k.json» → «k.json»). */
    public static String name(String shown, String last) {
        if (shown != null && !shown.trim().isEmpty()) return shown.trim();
        String s = last == null ? "" : last.substring(Math.max(last.lastIndexOf('/'), last.lastIndexOf(':')) + 1).trim();
        return s.isEmpty() ? "файл" : s;
    }
}
