package io.github.jonghwanwon.budgetminister.domain.importing;

import java.util.Locale;

/** 규칙 매칭 방식: 포함 · 일치 · 시작 (02_도메인_규칙.md 4절). DB enum `match_type`과 같은 값. */
public enum MatchType {
    CONTAINS,
    EQUALS,
    PREFIX;

    public String db() {
        return name().toLowerCase(Locale.ROOT);
    }

    public static MatchType fromDb(String value) {
        return value == null ? CONTAINS : valueOf(value.toUpperCase(Locale.ROOT));
    }
}
