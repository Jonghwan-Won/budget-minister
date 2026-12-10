package io.github.jonghwanwon.budgetminister.domain.ledger;

import java.util.Locale;

/** 대분류 종류: 수입 · 저축성 · 소비성. DB enum `group_type`과 같은 값(소문자). */
public enum GroupType {
    INCOME,
    SAVING,
    CONSUMPTION;

    public String db() {
        return name().toLowerCase(Locale.ROOT);
    }

    public static GroupType fromDb(String value) {
        return value == null ? null : valueOf(value.toUpperCase(Locale.ROOT));
    }
}
