package com.rufat.podhod;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.io.File;
import java.io.FileOutputStream;
import org.junit.Test;

/** Передача фонового пульса пакетами: ничего не теряется до подтверждения и не задваивается после. */
public class HrBgFileTest {
    private File tmp() throws Exception { File f = File.createTempFile("hrbg", ".csv"); f.delete(); return f; }

    @Test public void readDoesNotDelete() throws Exception {
        File f = tmp(); HrBgFile.append(f, 100, 70); HrBgFile.append(f, 160, 72);
        HrBgFile.Batch b = HrBgFile.read(f, 1000);
        assertEquals(2, b.rows.size()); assertTrue(f.exists()); assertEquals(f.length(), b.upto);
        /* приложение «упало» до подтверждения: следующая выдача отдаёт те же замеры */
        assertEquals(2, HrBgFile.read(f, 1000).rows.size());
    }

    @Test public void dropKeepsNewerSamples() throws Exception {
        File f = tmp(); HrBgFile.append(f, 100, 70); HrBgFile.append(f, 160, 72);
        HrBgFile.Batch b = HrBgFile.read(f, 1000);
        HrBgFile.append(f, 220, 75); /* служба дописала, пока приложение сохраняло */
        HrBgFile.drop(f, b.upto);
        HrBgFile.Batch c = HrBgFile.read(f, 1000);
        assertEquals(1, c.rows.size()); assertEquals(220, c.rows.get(0)[0]); assertEquals(75, c.rows.get(0)[1]);
        HrBgFile.drop(f, c.upto); assertFalse(f.exists());
    }

    @Test public void batchesAndBrokenLines() throws Exception {
        File f = tmp();
        try (FileOutputStream o = new FileOutputStream(f)) { o.write("1,60\nмусор\n2,61\n3,62\n4,6".getBytes("UTF-8")); }
        HrBgFile.Batch b = HrBgFile.read(f, 2);
        assertEquals(2, b.rows.size()); assertTrue(b.more);
        HrBgFile.drop(f, b.upto);
        HrBgFile.Batch c = HrBgFile.read(f, 100);
        assertEquals(1, c.rows.size()); assertEquals(3, c.rows.get(0)[0]); /* недописанная строка «4,6» ждёт конца */
    }

    @Test public void fullFileRefusesAppend() throws Exception {
        File f = tmp();
        try (FileOutputStream o = new FileOutputStream(f)) { o.write(new byte[(int) HrBgFile.MAX_BYTES + 1]); }
        assertFalse(HrBgFile.append(f, 1, 60));
    }

    @Test public void recoverAfterInterruptedReplace() throws Exception {
        File f = tmp(); File t = new File(f.getPath() + ".tmp");
        try (FileOutputStream o = new FileOutputStream(t)) { o.write("5,70\n".getBytes("UTF-8")); }
        HrBgFile.recover(f);
        assertTrue(f.exists()); assertFalse(t.exists()); assertEquals(5, HrBgFile.read(f, 10).rows.get(0)[0]);
    }

    @Test public void failedReplaceKeepsOriginal() throws Exception {
        File f = tmp(); HrBgFile.append(f, 1, 60); HrBgFile.append(f, 2, 61);
        File t = new File(f.getPath() + ".tmp"); t.mkdir(); new File(t, "x").createNewFile(); /* .tmp занят папкой: запись остатка сорвётся */
        try { HrBgFile.drop(f, 5); } catch (Exception e) { /* ожидаемо */ }
        assertEquals(2, HrBgFile.read(f, 10).rows.size());
        new File(t, "x").delete(); t.delete();
    }
}
