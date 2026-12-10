package io.github.jonghwanwon.budgetminister.domain.importing;

import java.time.LocalDate;
import java.time.LocalTime;

/**
 * 브라우저가 뱅크샐러드 엑셀에서 읽어 보낸 한 행 (05_엑셀가져오기_설계.md 2절).
 *
 * @param type 뱅샐 타입(지출/수입/이체). 비어 있으면 금액 부호로 정한다
 * @param cat  뱅샐 대분류(비어 있으면 "미분류")
 * @param raw  원본 금액(부호 유지, 원 단위)
 */
public record RawRow(
        LocalDate d, LocalTime t, String type, String cat, String desc, long raw, String pay, String memo) {

    public RawRow {
        t = t == null ? LocalTime.MIDNIGHT : t;
        cat = blankTo(cat, "미분류");
        desc = desc == null ? "" : desc.trim();
        pay = pay == null ? "" : pay.trim();
        memo = memo == null ? "" : memo.trim();
        type = blankTo(type, raw < 0 ? "지출" : "수입");
    }

    private static String blankTo(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value.trim();
    }
}
