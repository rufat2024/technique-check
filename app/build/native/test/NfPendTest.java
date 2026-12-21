package com.rufat.podhod;

import static org.junit.Assert.assertEquals;

import java.util.Map;
import org.junit.Test;

/** Вода с виджета копится по датам и не теряется при битых данных. */
public class NfPendTest {
    @Test public void addsByDate() {
        String s = NfPend.add("", "2026-12-21", 250);
        s = NfPend.add(s, "2026-12-21", 250);
        s = NfPend.add(s, "2026-12-22", 300);
        assertEquals(500, NfPend.forDate(s, "2026-12-21"));
        assertEquals(300, NfPend.forDate(s, "2026-12-22"));
        assertEquals(0, NfPend.forDate(s, "2026-12-23"));
    }

    @Test public void skipsBroken() {
        Map<String, Integer> m = NfPend.parse("2026-12-21=250;мусор;=5;2026-12-22=abc;2026-12-21=100");
        assertEquals(1, m.size());
        assertEquals(350, (int) m.get("2026-12-21"));
    }

    @Test public void formats() {
        assertEquals("1,25 л", NfPend.litres(1250));
        assertEquals("0,5 л", NfPend.litres(500));
        assertEquals("2 л", NfPend.litres(2000));
        assertEquals("8\u00a0240", NfPend.num(8240));
        assertEquals("950", NfPend.num(950));
    }
}
