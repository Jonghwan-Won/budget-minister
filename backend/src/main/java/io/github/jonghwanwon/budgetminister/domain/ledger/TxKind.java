package io.github.jonghwanwon.budgetminister.domain.ledger;

import java.util.Locale;

/** 내역 종류. 이체·숨김은 어떤 합계에도 넣지 않는다. DB enum `tx_kind`와 같은 값(소문자). */
public enum TxKind {
    INCOME,
    EXPENSE,
    TRANSFER,
    HIDDEN;

    public String db() {
        return name().toLowerCase(Locale.ROOT);
    }

    public static TxKind fromDb(String value) {
        return value == null ? null : valueOf(value.toUpperCase(Locale.ROOT));
    }

    /** 분류(소분류·구분)를 갖는 종류인지 — 수입·지출만 */
    public boolean classified() {
        return this == INCOME || this == EXPENSE;
    }
}
