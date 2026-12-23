package com.rufat.podhod;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

/** Обновление приложения берётся только с адреса наших выпусков. */
public class NfUpdTest {
    @Test public void ownReleaseOnly() {
        assertTrue(NfUpd.urlOk("https://github.com/rufat2024/technique-check/releases/download/podhod-230/podhod.apk"));
        assertFalse(NfUpd.urlOk(null));
        assertFalse(NfUpd.urlOk("http://github.com/rufat2024/technique-check/releases/download/podhod-230/podhod.apk"));
        assertFalse(NfUpd.urlOk("https://github.com/other/technique-check/releases/download/podhod-230/podhod.apk"));
        assertFalse(NfUpd.urlOk("https://github.com.evil.example/rufat2024/technique-check/releases/download/podhod-230/podhod.apk"));
        assertFalse(NfUpd.urlOk("https://github.com/rufat2024/technique-check/releases/download/podhod-230/podhod.apk?x=1"));
        assertFalse(NfUpd.urlOk("https://github.com/rufat2024/technique-check/releases/download/podhod-230/../x/podhod.apk"));
        assertFalse(NfUpd.urlOk("https://evil.example/podhod.apk"));
    }

    @Test public void shaAndHex() {
        assertTrue(NfUpd.shaOk("0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"));
        assertFalse(NfUpd.shaOk("0123"));
        assertFalse(NfUpd.shaOk(null));
        assertEquals("00ff10", NfUpd.hex(new byte[] {0, (byte) 255, 16}));
    }
}
