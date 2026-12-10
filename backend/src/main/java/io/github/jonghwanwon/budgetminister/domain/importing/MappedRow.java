package io.github.jonghwanwon.budgetminister.domain.importing;

import io.github.jonghwanwon.budgetminister.domain.ledger.CategoryRef;
import io.github.jonghwanwon.budgetminister.domain.ledger.Nature;
import io.github.jonghwanwon.budgetminister.domain.ledger.TxKind;

/**
 * mapRow 결과 (05_엑셀가져오기_설계.md 3절).
 *
 * @param kind          수입·지출이면 분류됨, 이체면 제외 대상
 * @param category      수입·지출일 때만
 * @param amount        원 단위. 지출 환불은 음수
 * @param reason        근거 문자열(규칙 “키워드”, 뱅샐 분류 …)
 * @param excludeReason 제외(이체)일 때 사유
 */
public record MappedRow(TxKind kind, CategoryRef category, Nature nature, long amount, String reason, String excludeReason) {

    public static final String REASON_NEEDS_REVIEW = "미분류 · 확인 필요";

    public boolean excluded() {
        return kind == TxKind.TRANSFER;
    }

    public boolean needsReview() {
        return REASON_NEEDS_REVIEW.equals(reason);
    }

    static MappedRow exclude(long amount, String why) {
        return new MappedRow(TxKind.TRANSFER, null, null, amount, why, why);
    }
}
