package com.rufat.podhod;

/** Проверки обновления приложения без Android, чтобы их можно было тестировать отдельно. */
public class NfUpd {
    /** Адрес годится, только если это сборка с нашего сайта по https или из наших выпусков на GitHub (запасные адреса в upd.js): ни другого сайта, ни хвостов. */
    public static boolean urlOk(String u) {
        return u != null && u.matches("https://((nookfit\\.app|nookfit-site\\.rufat2005\\.workers\\.dev)/apk/podhod-\\d+\\.apk|github\\.com/rufat2024/technique-check/releases/download/podhod-\\d+/podhod\\.apk)");
    }

    public static boolean shaOk(String s) {
        return s != null && s.matches("[0-9a-f]{64}");
    }

    /**
     * Какие сведения о подписи просить у Android. На Android 9 и 10 подпись файла, который ещё не установлен,
     * читается только со старым признаком GET_SIGNATURES, поэтому с Android 9 просим оба.
     */
    public static int signFlags(int sdk, int oldFlag, int newFlag) { return sdk >= 28 ? oldFlag | newFlag : oldFlag; }

    /** Хватает ли места на телефоне: total меньше нуля или ноль, если размер файла неизвестен. */
    public static boolean roomOk(long total, long free) { return total <= 0 || free <= 0 || free > total; }

    /** Код ошибки для приложения. Кончилось место при записи — «space», а не «нет связи». */
    public static String errCode(String m) {
        if (m == null) return "net";
        if (m.contains("ENOSPC") || m.contains("No space left")) return "space";
        return m.matches("http|url|cancel|hash|broken|package|sign|older|space") ? m : "net";
    }

    public static String hex(byte[] b) {
        StringBuilder s = new StringBuilder();
        for (byte x : b) s.append(String.format("%02x", x));
        return s.toString();
    }
}
