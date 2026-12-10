package io.github.jonghwanwon.budgetminister.domain.report;

/**
 * 기간 집계 KPI. 이체·숨김은 이미 빠진 합계를 받는다. (02_도메인_규칙.md 3절)
 * 금액은 원 단위 정수.
 */
public record Kpi(long income, long saving, long fixed, long variable) {

    /** 소비성지출 = 고정 + 변동 */
    public long consumption() {
        return fixed + variable;
    }

    /** 잔액 = 수입 − 저축성 − 고정 − 변동 */
    public long balance() {
        return income - saving - fixed - variable;
    }

    /** 모은 돈 = 수입 − 고정 − 변동 (= 저축성 + 잔액) */
    public long kept() {
        return income - fixed - variable;
    }

    /** 저축비율 (수입 0이면 0) */
    public double savingRate() {
        return income == 0L ? 0.0 : (double) saving / income;
    }

    /** 소비비율 (수입 0이면 0) */
    public double consumptionRate() {
        return income == 0L ? 0.0 : (double) consumption() / income;
    }
}
