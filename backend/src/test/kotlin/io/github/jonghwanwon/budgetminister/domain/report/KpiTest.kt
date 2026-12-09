package io.github.jonghwanwon.budgetminister.domain.report

import org.assertj.core.api.Assertions.assertThat
import org.assertj.core.data.Offset
import org.junit.jupiter.api.Test

// 08_테스트시나리오.md 5절 픽스처 S (AGG-1 ~ AGG-3, AGG-5)
class KpiTest {
    private val kpi = Kpi(income = 8_000_000, saving = 1_500_000, fixed = 2_500_000, variable = 1_200_000)

    @Test
    fun `AGG-1 소비성지출은 고정과 변동의 합`() {
        assertThat(kpi.consumption).isEqualTo(3_700_000)
    }

    @Test
    fun `AGG-2 잔액과 모은 돈`() {
        assertThat(kpi.balance).isEqualTo(2_800_000)
        assertThat(kpi.kept).isEqualTo(4_300_000)
        assertThat(kpi.kept).isEqualTo(kpi.saving + kpi.balance)
    }

    @Test
    fun `AGG-3 저축비율과 소비비율`() {
        assertThat(kpi.savingRate).isCloseTo(0.1875, Offset.offset(1e-9))
        assertThat(kpi.consumptionRate).isCloseTo(0.4625, Offset.offset(1e-9))
    }

    @Test
    fun `AGG-5 수입이 0이면 비율은 0`() {
        val noIncome = Kpi(income = 0, saving = 0, fixed = 100_000, variable = 50_000)
        assertThat(noIncome.savingRate).isZero()
        assertThat(noIncome.consumptionRate).isZero()
    }
}
