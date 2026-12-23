package com.rufat.podhod;

/** Проверки обновления приложения без Android, чтобы их можно было тестировать отдельно. */
public class NfUpd {
    /** Адрес годится, только если это файл наших выпусков по https: ни другого сайта, ни другого репозитория, ни хвостов. */
    public static boolean urlOk(String u) {
        return u != null && u.matches("https://github\\.com/rufat2024/technique-check/releases/download/podhod-\\d+/podhod\\.apk");
    }

    public static boolean shaOk(String s) {
        return s != null && s.matches("[0-9a-f]{64}");
    }

    public static String hex(byte[] b) {
        StringBuilder s = new StringBuilder();
        for (byte x : b) s.append(String.format("%02x", x));
        return s.toString();
    }
}
