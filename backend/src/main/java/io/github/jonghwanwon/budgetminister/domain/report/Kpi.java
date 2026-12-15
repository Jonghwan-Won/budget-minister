package io.github.jonghwanwon.budgetminister.domain.report;

/**
 * 기간 집계 KPI. 이체·숨김은 이미 빠진 합계를 받는다. (02_도메인_규칙.md 3절)
 * 금액은 원 단위 정수.
 *
 * @param settlement 수입 중 정산 성격(더치페이 정산·분담금·계좌 환불) 합계. 수입에 포함돼 있다.
 *                   실수입·실제 부담 소비 계산과 비율에서만 뺀다. 모은 돈·잔액은 영향 없음(양쪽에서 같은 금액을 빼므로)
 */
public record Kpi(long income, long saving, long fixed, long variable, long settlement) {

    public Kpi(long income, long saving, long fixed, long variable) {
        this(income, saving, fixed, variable, 0);
    }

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

    /** 실수입 = 수입 − 정산 */
    public long realIncome() {
        return income - settlement;
    }

    /** 실제 부담 소비 = 소비성지출 − 정산 */
    public long realConsumption() {
        return consumption() - settlement;
    }

    /** 저축비율 = 저축성 / 실수입 (실수입 0 이하면 0). 정산이 없으면 수입 기준과 같다 */
    public double savingRate() {
        return realIncome() <= 0L ? 0.0 : (double) saving / realIncome();
    }

    /** 소비비율 = 실제 부담 소비 / 실수입 (실수입 0 이하면 0) */
    public double consumptionRate() {
        return realIncome() <= 0L ? 0.0 : (double) realConsumption() / realIncome();
    }
}
