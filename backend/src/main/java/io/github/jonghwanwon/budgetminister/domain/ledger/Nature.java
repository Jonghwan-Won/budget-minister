package io.github.jonghwanwon.budgetminister.domain.ledger;

import java.util.Locale;

/** 구분: 수입 · 저축성 · 고정 · 변동 (02_도메인_규칙.md 1절). DB enum `nature`와 같은 값(소문자). */
public enum Nature {
    INCOME,
    SAVING,
    FIXED,
    VARIABLE;

    public String db() {
        return name().toLowerCase(Locale.ROOT);
    }

    public static Nature fromDb(String value) {
        return value == null ? null : valueOf(value.toUpperCase(Locale.ROOT));
    }
}
