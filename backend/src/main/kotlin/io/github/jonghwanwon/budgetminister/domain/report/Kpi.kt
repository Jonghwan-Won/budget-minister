package io.github.jonghwanwon.budgetminister.domain.report

/**
 * 기간 집계 KPI. 이체·숨김은 이미 빠진 합계를 받는다. (02_도메인_규칙.md 3절)
 * 금액은 원 단위 정수.
 */
data class Kpi(
    val income: Long,
    val saving: Long,
    val fixed: Long,
    val variable: Long,
) {
    /** 소비성지출 = 고정 + 변동 */
    val consumption: Long get() = fixed + variable

    /** 잔액 = 수입 − 저축성 − 고정 − 변동 */
    val balance: Long get() = income - saving - fixed - variable

    /** 모은 돈 = 수입 − 고정 − 변동 (= 저축성 + 잔액) */
    val kept: Long get() = income - fixed - variable

    /** 저축비율 (수입 0이면 0) */
    val savingRate: Double get() = if (income == 0L) 0.0 else saving.toDouble() / income

    /** 소비비율 (수입 0이면 0) */
    val consumptionRate: Double get() = if (income == 0L) 0.0 else consumption.toDouble() / income
}
