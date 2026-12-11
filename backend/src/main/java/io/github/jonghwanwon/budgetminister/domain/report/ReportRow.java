package io.github.jonghwanwon.budgetminister.domain.report;

import io.github.jonghwanwon.budgetminister.domain.ledger.GroupType;
import io.github.jonghwanwon.budgetminister.domain.ledger.Nature;
import io.github.jonghwanwon.budgetminister.domain.ledger.TxKind;
import java.time.LocalDate;

/**
 * 집계 재료: 날짜·종류·구분·분류·결제수단별로 미리 더한 금액 한 줄. 숨김은 빠져 있고 이체는 들어 있다(내역 있는 달 판정용).
 *
 * @param groupName  대분류 이름(이체면 null)
 * @param groupSort  대분류 순서(결산표 행 순서)
 * @param settlement 정산 성격 수입 소분류(category.is_settlement)
 * @param amount     원 단위 합계(환불은 음수 지출이라 이미 차감됨)
 */
public record ReportRow(
        LocalDate date, TxKind kind, Nature nature, String groupName, GroupType groupType, int groupSort,
        String categoryName, boolean settlement, String paymentMethod, long amount) {

    boolean consumption() {
        return nature == Nature.FIXED || nature == Nature.VARIABLE;
    }

    boolean income() {
        return kind == TxKind.INCOME;
    }

    static Kpi kpiOf(Iterable<ReportRow> rows) {
        long income = 0;
        long saving = 0;
        long fixed = 0;
        long variable = 0;
        long settlement = 0;
        for (ReportRow r : rows) {
            if (r.kind == TxKind.INCOME) {
                income += r.amount;
                if (r.settlement) settlement += r.amount;
            } else if (r.nature == Nature.SAVING) saving += r.amount;
            else if (r.nature == Nature.FIXED) fixed += r.amount;
            else if (r.nature == Nature.VARIABLE) variable += r.amount;
        }
        return new Kpi(income, saving, fixed, variable, settlement);
    }
}
