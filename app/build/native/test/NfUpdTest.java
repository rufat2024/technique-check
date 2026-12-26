package com.rufat.podhod;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

/** Обновление приложения берётся только с адреса наших выпусков. */
public class NfUpdTest {
    @Test public void ownReleaseOnly() {
        assertTrue(NfUpd.urlOk("https://nookfit.app/apk/podhod-230.apk"));
        assertTrue(NfUpd.urlOk("https://nookfit-site.rufat2005.workers.dev/apk/podhod-230.apk"));
        assertFalse(NfUpd.urlOk(null));
        assertFalse(NfUpd.urlOk("http://nookfit.app/apk/podhod-230.apk"));
        assertFalse(NfUpd.urlOk("https://nookfit.app.evil.example/apk/podhod-230.apk"));
        assertFalse(NfUpd.urlOk("https://nookfitxapp/apk/podhod-230.apk"));
        assertFalse(NfUpd.urlOk("https://nookfit.app/apk/podhod-develop.apk"));
        assertFalse(NfUpd.urlOk("https://nookfit.app/apk/podhod-230.apk?x=1"));
        assertFalse(NfUpd.urlOk("https://nookfit.app/apk/podhod-230/../x.apk"));
        assertTrue(NfUpd.urlOk("https://github.com/rufat2024/technique-check/releases/download/podhod-230/podhod.apk"));
        assertFalse(NfUpd.urlOk("https://github.com/other/technique-check/releases/download/podhod-230/podhod.apk"));
        assertFalse(NfUpd.urlOk("https://github.com/rufat2024/technique-check/releases/download/podhod-230/../x/podhod.apk"));
        assertFalse(NfUpd.urlOk("https://evil.example/podhod.apk"));
    }

    @Test public void signFlagsForFile() {
        assertEquals(0x40, NfUpd.signFlags(26, 0x40, 0x08000000));
        assertEquals(0x08000040, NfUpd.signFlags(28, 0x40, 0x08000000)); /* Android 9 */
        assertEquals(0x08000040, NfUpd.signFlags(29, 0x40, 0x08000000)); /* Android 10 */
        assertEquals(0x08000040, NfUpd.signFlags(35, 0x40, 0x08000000));
    }

    @Test public void errorCodes() {
        assertEquals("space", NfUpd.errCode("write failed: ENOSPC (No space left on device)"));
        assertEquals("space", NfUpd.errCode("space"));
        assertEquals("hash", NfUpd.errCode("hash"));
        assertEquals("net", NfUpd.errCode("Connection reset"));
        assertEquals("net", NfUpd.errCode(null));
    }

    @Test public void roomOnPhone() {
        assertTrue(NfUpd.roomOk(58000000, 90000000));
        assertFalse(NfUpd.roomOk(58000000, 20000000));
        assertTrue(NfUpd.roomOk(-1, 20000000)); /* сервер не назвал размер */
    }

    @Test public void shaAndHex() {
        assertTrue(NfUpd.shaOk("0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"));
        assertFalse(NfUpd.shaOk("0123"));
        assertFalse(NfUpd.shaOk(null));
        assertEquals("00ff10", NfUpd.hex(new byte[] {0, (byte) 255, 16}));
    }
}
