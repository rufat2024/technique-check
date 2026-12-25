package com.rufat.podhod;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

/** Правила нативной части: числа из приложения, нажатие на виджете, мини-окно, плавающее окно. */
public class NfLogicTest {
    @Test public void hrLinkIsRebuiltAfterLongLoss() {
        long m = 60000L, now = 100 * m;
        assertFalse(NfLogic.hrRebuild(true, now, 0, 0)); /* на связи: не трогаем */
        assertFalse(NfLogic.hrRebuild(false, now, now - 2 * m, 0)); /* датчик мог отойти ненадолго */
        assertTrue(NfLogic.hrRebuild(false, now, now - 3 * m, now - 5 * m));
        assertFalse(NfLogic.hrRebuild(false, now, now - 30 * m, now - 4 * m)); /* только что пробовали */
    }

    @Test public void numberOfAnyKind() {
        assertEquals(Long.valueOf(23), NfLogic.num(Integer.valueOf(23)));
        assertEquals(Long.valueOf(1790000000000L), NfLogic.num(Long.valueOf(1790000000000L)));
        assertEquals(Long.valueOf(1235), NfLogic.num(Double.valueOf(1234.6)));
        assertNull(NfLogic.num(null));
        assertNull(NfLogic.num("23"));
        assertNull(NfLogic.num(Double.valueOf(Double.NaN)));
    }

    @Test public void numberWithDefault() {
        assertEquals(1790000000000L, NfLogic.num(Long.valueOf(1790000000000L), 0L));
        assertEquals(7L, NfLogic.num(null, 7L));
        assertEquals(1851, NfLogic.num(Double.valueOf(1850.5), 0));
        assertEquals(250, NfLogic.num(null, 250));
        assertEquals(Integer.MAX_VALUE, NfLogic.num(Long.valueOf(1790000000000L), 0));
    }

    @Test public void widgetActionOnce() {
        assertTrue(NfLogic.quickFresh(false, 0x10000000));
        assertFalse(NfLogic.quickFresh(true, 0x10000000));
        assertFalse(NfLogic.quickFresh(false, 0x10000000 | NfLogic.FROM_HISTORY));
    }

    @Test public void ownWindowIsNotLeaving() {
        assertTrue(NfLogic.ownWindow(7, null, "com.rufat.podhod")); /* камера, выбор файла, запрос доступа */
        assertTrue(NfLogic.ownWindow(-1, "com.rufat.podhod", "com.rufat.podhod")); /* свой экран (вход) */
        assertFalse(NfLogic.ownWindow(-1, "org.video", "com.rufat.podhod")); /* ушёл смотреть видео */
        assertFalse(NfLogic.ownWindow(-1, null, "com.rufat.podhod"));
    }

    @Test public void onlyLinkLeavesClipboard() {
        assertEquals("https://podhod.rufat2005.workers.dev/k/7k2m9xqa4hwt", NfLogic.linkIn("Смотри: https://podhod.rufat2005.workers.dev/k/7k2m9xqa4hwt."));
        assertEquals("nookfit://k/7k2m-9xqa-4hwt", NfLogic.linkIn("nookfit://k/7k2m-9xqa-4hwt"));
        assertEquals("NF1.eyJ2IjoxLCJuYW1lIjoi_w-w", NfLogic.linkIn("1. Приседания\nNF1.eyJ2IjoxLCJuYW1lIjoi_w-w\n"));
        assertEquals("7k2m-9xqa-4hwt", NfLogic.linkIn(" 7k2m-9xqa-4hwt \n"));
        assertEquals("abcd-efgh-jkmn", NfLogic.linkIn("abcd-efgh-jkmn"));
        assertEquals("", NfLogic.linkIn("Мой пароль qwerty12345"));
        assertEquals("", NfLogic.linkIn("https://bank.example/pay?k=7k2m9xqa4hwt"));
        assertEquals("", NfLogic.linkIn("тренировочка")); /* двенадцать букв без единой цифры */
        assertEquals("", NfLogic.linkIn(null));
    }

    @Test public void floatStaysOnScreen() {
        assertEquals(40, NfLogic.inside(40, 500, 1080));
        assertEquals(880, NfLogic.inside(1500, 200, 1080)); /* перетащили вниз, потом повернули телефон */
        assertEquals(0, NfLogic.inside(-300, 200, 1080));
        assertEquals(0, NfLogic.inside(50, 1200, 1080)); /* окно больше экрана */
    }
}
