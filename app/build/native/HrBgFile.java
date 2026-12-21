package com.rufat.podhod;

import java.io.File;
import java.io.FileOutputStream;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/**
 * Файл накопленных замеров пульса «сек,уд\n».
 * Выдача пакетами: read() ничего не удаляет и возвращает, до какого байта прочитано;
 * drop() убирает прочитанное только после того, как приложение подтвердило сохранение.
 * Без Android-зависимостей, чтобы проверялось обычными JUnit-тестами.
 */
public final class HrBgFile {
    public static final long MAX_BYTES = 400000; /* около 20 суток замеров */

    public static final class Batch {
        public final List<long[]> rows = new ArrayList<>();
        public long upto; /* сколько байт с начала файла покрывает этот пакет */
        public boolean more; /* в файле есть ещё строки после пакета */
    }

    private HrBgFile() {}

    /** Дописать замер. false — файл заполнен, замер не записан. */
    public static boolean append(File f, long sec, int bpm) throws Exception {
        if (f.length() > MAX_BYTES) return false;
        try (FileOutputStream o = new FileOutputStream(f, true)) { o.write((sec + "," + bpm + "\n").getBytes(StandardCharsets.US_ASCII)); }
        return true;
    }

    /** Прочитать до max целых строк с начала файла. Недописанная последняя строка (без \n) не берётся. */
    public static Batch read(File f, int max) throws Exception {
        Batch b = new Batch();
        if (!f.exists()) return b;
        byte[] all;
        /* readAllBytes есть только с Android 13, поэтому читаем целиком через RandomAccessFile */
        try (RandomAccessFile in = new RandomAccessFile(f, "r")) { all = new byte[(int) in.length()]; in.readFully(all); }
        int start = 0;
        for (int i = 0; i < all.length; i++) {
            if (all[i] != '\n') continue;
            if (b.rows.size() >= max) { b.more = true; break; }
            String line = new String(all, start, i - start, StandardCharsets.US_ASCII);
            start = i + 1; b.upto = start;
            String[] p = line.split(",");
            if (p.length != 2) continue;
            try { b.rows.add(new long[] { Long.parseLong(p[0].trim()), Integer.parseInt(p[1].trim()) }); } catch (NumberFormatException e) { /* битая строка пропускается */ }
        }
        return b;
    }

    /**
     * Убрать первые upto байт (уже сохранённые приложением); дописанное позже остаётся.
     * Исходный файл не удаляется, пока замена не подтверждена: остаток сначала пишется в .tmp, затем заменяет файл.
     * Если замена сорвалась, файл остаётся целым (замеры придут ещё раз, приложение отбросит повторы).
     */
    public static void drop(File f, long upto) throws Exception {
        recover(f);
        if (upto <= 0 || !f.exists()) return;
        long len = f.length();
        if (upto >= len) { if (!f.delete() && f.exists()) throw new Exception("не удалось удалить файл"); return; }
        byte[] rest = new byte[(int) (len - upto)];
        try (RandomAccessFile r = new RandomAccessFile(f, "r")) { r.seek(upto); r.readFully(rest); }
        File tmp = new File(f.getPath() + ".tmp");
        try (FileOutputStream o = new FileOutputStream(tmp)) { o.write(rest); o.getFD().sync(); }
        if (!tmp.renameTo(f)) { tmp.delete(); throw new Exception("не удалось заменить файл"); }
    }

    /** После прерванной замены: если остался .tmp, а основного файла нет, вернуть .tmp на место; лишний .tmp убрать. */
    public static void recover(File f) {
        File tmp = new File(f.getPath() + ".tmp");
        if (!tmp.exists()) return;
        if (!f.exists()) tmp.renameTo(f); else tmp.delete();
    }
}
