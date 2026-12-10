package io.github.jonghwanwon.budgetminister.domain.report;

import static org.assertj.core.api.Assertions.assertThat;

import org.assertj.core.data.Offset;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

// 08_테스트시나리오.md 5절 픽스처 S (AGG-1 ~ AGG-3, AGG-5)
class KpiTest {

    private final Kpi kpi = new Kpi(8_000_000, 1_500_000, 2_500_000, 1_200_000);

    @Test
    @DisplayName("AGG-1 소비성지출은 고정과 변동의 합")
    void consumptionIsFixedPlusVariable() {
        assertThat(kpi.consumption()).isEqualTo(3_700_000);
    }

    @Test
    @DisplayName("AGG-2 잔액과 모은 돈")
    void balanceAndKept() {
        assertThat(kpi.balance()).isEqualTo(2_800_000);
        assertThat(kpi.kept()).isEqualTo(4_300_000);
        assertThat(kpi.kept()).isEqualTo(kpi.saving() + kpi.balance());
    }

    @Test
    @DisplayName("AGG-3 저축비율과 소비비율")
    void savingRateAndConsumptionRate() {
        assertThat(kpi.savingRate()).isCloseTo(0.1875, Offset.offset(1e-9));
        assertThat(kpi.consumptionRate()).isCloseTo(0.4625, Offset.offset(1e-9));
    }

    @Test
    @DisplayName("AGG-5 수입이 0이면 비율은 0")
    void ratesAreZeroWhenNoIncome() {
        Kpi noIncome = new Kpi(0, 0, 100_000, 50_000);
        assertThat(noIncome.savingRate()).isZero();
        assertThat(noIncome.consumptionRate()).isZero();
    }
}
