package com.rufat.podhod;

import java.util.LinkedHashMap;
import java.util.Map;

/** Вода, добавленная кнопкой виджета, пока приложение закрыто: «дата=мл;дата=мл». Чистая логика, без Android. */
public final class NfPend {
    private NfPend() { }

    public static Map<String, Integer> parse(String s) {
        Map<String, Integer> m = new LinkedHashMap<>();
        if (s == null || s.isEmpty()) return m;
        for (String part : s.split(";")) {
            int eq = part.indexOf('=');
            if (eq <= 0) continue;
            try {
                int ml = Integer.parseInt(part.substring(eq + 1).trim());
                if (ml > 0) m.merge(part.substring(0, eq).trim(), ml, Integer::sum);
            } catch (NumberFormatException e) { /* битую запись пропускаем */ }
        }
        return m;
    }

    public static String format(Map<String, Integer> m) {
        StringBuilder b = new StringBuilder();
        for (Map.Entry<String, Integer> e : m.entrySet()) {
            if (e.getValue() == null || e.getValue() <= 0) continue;
            if (b.length() > 0) b.append(';');
            b.append(e.getKey()).append('=').append(e.getValue());
        }
        return b.toString();
    }

    public static String add(String s, String date, int ml) {
        Map<String, Integer> m = parse(s);
        int v = m.getOrDefault(date, 0) + ml;
        if (v > 20000) v = 20000; /* защита от «залипшей» кнопки */
        m.put(date, v);
        return format(m);
    }

    public static int forDate(String s, String date) {
        Integer v = parse(s).get(date);
        return v == null ? 0 : v;
    }

    /** «1,25 л», «0,5 л», «2 л» */
    public static String litres(int ml) {
        double l = Math.round(ml / 10.0) / 100.0;
        String t = String.format(java.util.Locale.US, "%.2f", l);
        while (t.contains(".") && (t.endsWith("0") || t.endsWith("."))) t = t.substring(0, t.length() - 1);
        return t.replace('.', ',') + " л";
    }

    /** «8 240» с неразрывным пробелом */
    public static String num(int n) {
        String s = Integer.toString(Math.abs(n));
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < s.length(); i++) {
            if (i > 0 && (s.length() - i) % 3 == 0) b.append('\u00a0');
            b.append(s.charAt(i));
        }
        return (n < 0 ? "−" : "") + b;
    }
}
