package com.rufat.podhod;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Правила нативной части без Android-зависимостей, чтобы проверялись обычными JUnit-тестами. */
public final class NfLogic {
    /* Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY: приложение открыли из списка недавних */
    static final int FROM_HISTORY = 0x00100000;

    private NfLogic() {}

    /**
     * Число из вызова приложения. Маленькое целое приходит как Integer, большое как Long, дробное как Double,
     * а call.getLong и call.getDouble берут не все эти виды и вместо числа молча отдают пустоту.
     */
    public static Long num(Object v) {
        if (v instanceof Double || v instanceof Float) {
            double d = ((Number) v).doubleValue();
            return Double.isNaN(d) || Double.isInfinite(d) ? null : (Long) Math.round(d);
        }
        return v instanceof Number ? (Long) ((Number) v).longValue() : null;
    }

    public static long num(Object v, long def) { Long n = num(v); return n == null ? def : n; }

    public static int num(Object v, int def) {
        Long n = num(v);
        return n == null ? def : (int) Math.max(Integer.MIN_VALUE, Math.min(Integer.MAX_VALUE, n));
    }

    /** Действие с виджета выполняем один раз: восстановленный экран и запуск из недавних приносят старое нажатие. */
    public static boolean quickFresh(boolean restored, int intentFlags) {
        return !restored && (intentFlags & FROM_HISTORY) == 0;
    }

    /**
     * Приложение само открывает окно, из которого человек вернётся: камеру, выбор файла, вход, свой экран.
     * Мини-окно тогда не нужно. Обычный переход в другое приложение (код меньше нуля, чужой пакет) сюда не входит.
     */
    public static boolean ownWindow(int requestCode, String targetPackage, String me) {
        return requestCode >= 0 || (targetPackage != null && targetPackage.equals(me));
    }

    /**
     * Фоновый пульс: пора ли закрыть старую связь с датчиком и создать новую. Обычно Android сам ждёт устройство, но после выключения
     * Bluetooth прежний объект связи не оживает. Трёх минут хватает обычному переподключению, чаще раза в пять минут не пробуем.
     */
    public static boolean hrRebuild(boolean connected, long now, long downSince, long lastTry) {
        return !connected && now - downSince >= 180000L && now - lastTry >= 300000L;
    }

    /* ссылка на комплекс, снимок «NF1.…» из сообщения или один код (12 знаков, можно с чёрточками); разбирает их app/cxlink.js */
    private static final Pattern LINK = Pattern.compile("NF1\\.[A-Za-z0-9_-]{20,200000}|(?:https?://[^\\s/]{1,200}/|nookfit://)k/[0-9A-Za-z-]{12,20}");

    /** Из буфера обмена приложению отдаём только ссылку на комплекс или код: пароль или чужая переписка туда не попадут. */
    public static String linkIn(CharSequence t) {
        String s = t == null ? "" : t.toString().trim();
        Matcher m = LINK.matcher(s);
        if (m.find()) return m.group();
        /* код без чёрточек и без единой цифры не отличить от обычного слова */
        return s.matches("[0-9\\p{L}](?:[ -]?[0-9\\p{L}]){11}") && s.matches("(?:.*[0-9].*|[^-]{4}-[^-]{4}-[^-]{4})") ? s : "";
    }

    /** Время вида 51:52. */
    public static String clock(long s) { if (s < 0) s = 0; return (s / 60) + ":" + (s % 60 < 10 ? "0" : "") + (s % 60); }

    /**
     * Что сейчас показать в плавающем окне: заголовок, большое время, строка снизу. Окно считает само по расписанию этапов:
     * страница приложения в фоне может спать, и присланный ею текст замирал.
     * ends: когда кончается каждый этап, мс; over: заголовок после конца; from: от чего считать «всего» после конца (0 — не писать).
     */
    public static String[] plan(long now, long[] ends, String[] names, String sub, String over, long from) {
        int n = ends.length, i = 0; while (i < n && now >= ends[i]) i++;
        long last = n > 0 ? ends[n - 1] : now;
        if (i >= n) return new String[] { over, "+" + clock((now - last) / 1000), from > 0 ? "всего " + clock((now - from) / 1000) : sub };
        return new String[] { i < names.length ? names[i] : "", clock((last - now + 999) / 1000), n > 1 ? "Этап " + (i + 1) + " из " + n + " · ещё " + clock((ends[i] - now + 999) / 1000) : sub };
    }

    /** Положение плавающего окна: целиком на экране, даже если экран повернули. */
    public static int inside(int pos, int size, int screen) {
        return Math.max(0, Math.min(pos, screen - size));
    }
}
