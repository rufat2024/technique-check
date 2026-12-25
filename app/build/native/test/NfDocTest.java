package com.rufat.podhod;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import org.junit.Test;

/** Выбор файла: какие файлы можно выбрать, предел размера, чтение текста и имя. */
public class NfDocTest {
    private static ByteArrayInputStream in(int n) { return new ByteArrayInputStream(new byte[n]); }

    @Test public void messengerFilesStaySelectable() {
        for (String m : new String[] { "application/json", "text/*", "application/octet-stream" }) assertTrue(m, Arrays.asList(NfDoc.mimes("json")).contains(m));
        for (String m : new String[] { "text/*", "text/comma-separated-values", "application/vnd.ms-excel", "application/octet-stream" }) assertTrue(m, Arrays.asList(NfDoc.mimes("csv")).contains(m));
        assertArrayEquals(NfDoc.mimes("json"), NfDoc.mimes(null));
        assertArrayEquals(NfDoc.mimes("csv"), NfDoc.mimes("table"));
        /* ни камеры, ни картинок в списке нет */
        for (String k : new String[] { "json", "csv" }) for (String m : NfDoc.mimes(k)) assertTrue(m, m.startsWith("text/") || m.startsWith("application/"));
    }

    @Test public void sizeLimit() throws IOException {
        assertEquals(100000, NfDoc.read(in(100000), 100000, 100000).length);
        assertNull(NfDoc.read(in(100001), 0, 100000)); /* хранилище не назвало размер */
        assertNull(NfDoc.read(in(100001), 5, 100000)); /* назвало неверно */
        assertEquals(70000, NfDoc.read(in(70000), 5, 100000).length);
        assertEquals(0, NfDoc.read(in(0), 0, 0).length);
        assertNull(NfDoc.read(in(1), -1, 0));
    }

    @Test public void bigFileIsNotRead() throws IOException {
        InputStream never = new InputStream() { @Override public int read() throws IOException { throw new IOException("читать не должны"); } };
        assertNull(NfDoc.read(never, NfDoc.MAX + 1L, NfDoc.MAX));
        assertNull(NfDoc.read(never, 5000000000L, NfDoc.MAX));
    }

    @Test public void utf8() {
        String s = "{\"n\":\"Жим 💪\"}";
        assertEquals(s, NfDoc.text(s.getBytes(StandardCharsets.UTF_8)));
        assertEquals(s, NfDoc.text(("\uFEFF" + s).getBytes(StandardCharsets.UTF_8)));
        assertEquals("", NfDoc.text(new byte[0]));
        assertEquals("", NfDoc.text(new byte[] { (byte) 0xEF, (byte) 0xBB, (byte) 0xBF }));
        assertEquals("a\uFFFD", NfDoc.text(new byte[] { 'a', (byte) 0xFF }));
    }

    /* таблица, сохранённая в Excel как «Текст Юникод» */
    @Test public void utf16() {
        String s = "Дата;Жим";
        assertEquals(s, NfDoc.text(("\uFEFF" + s).getBytes(StandardCharsets.UTF_16LE)));
        assertEquals(s, NfDoc.text(("\uFEFF" + s).getBytes(StandardCharsets.UTF_16BE)));
    }

    @Test public void fileName() {
        assertEquals("k.json", NfDoc.name(" k.json ", "x"));
        assertEquals("k.json", NfDoc.name(null, "primary:Download/k.json"));
        assertEquals("1000", NfDoc.name("", "document:1000"));
        assertEquals("файл", NfDoc.name(null, null));
        assertEquals("файл", NfDoc.name(null, "primary:"));
    }
}
