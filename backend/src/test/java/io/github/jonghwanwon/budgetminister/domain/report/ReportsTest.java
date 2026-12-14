package io.github.jonghwanwon.budgetminister.domain.report;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.jonghwanwon.budgetminister.domain.ledger.GroupType;
import io.github.jonghwanwon.budgetminister.domain.ledger.Nature;
import io.github.jonghwanwon.budgetminister.domain.ledger.TxKind;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

// 08_테스트시나리오.md 5절 (AGG-4, AGG-6, AGG-10) + 02장 3.2 결산표·TOP 10
class ReportsTest {

    private static final YearMonth DEC = YearMonth.of(2026, 12);

    private static ReportRow income(LocalDate d, long amount) {
        return new ReportRow(d, TxKind.INCOME, Nature.INCOME, "수입", GroupType.INCOME, 0, "급여", false, "KB", amount);
    }

    private static ReportRow expense(LocalDate d, Nature n, String group, int sort, String cat, String pay, long amount) {
        GroupType type = n == Nature.SAVING ? GroupType.SAVING : GroupType.CONSUMPTION;
        return new ReportRow(d, TxKind.EXPENSE, n, group, type, sort, cat, false, pay, amount);
    }

    private static ReportRow transfer(LocalDate d, long amount) {
        return new ReportRow(d, TxKind.TRANSFER, null, null, null, 0, null, false, "KB", amount);
    }

    /** 픽스처 S: 수입 8,000,000 / 저축성 1,500,000 / 고정 2,500,000 / 변동 1,200,000(환불 −50,000 포함) / 이체 1,000,000 (숨김은 쿼리에서 빠짐) */
    private static List<ReportRow> fixtureS() {
        return List.of(
                income(DEC.atDay(1), 8_000_000),
                expense(DEC.atDay(2), Nature.SAVING, "저축성지출", 1, "예/적금", "KB", 1_500_000),
                expense(DEC.atDay(3), Nature.FIXED, "주거비", 2, "관리비", "KB", 2_500_000),
                expense(DEC.atDay(4), Nature.VARIABLE, "식비", 3, "외식/배달", "카드", 1_250_000),
                expense(DEC.atDay(5), Nature.VARIABLE, "식비", 3, "외식/배달", "카드", -50_000),
                transfer(DEC.atDay(6), 1_000_000));
    }

    @Test
    @DisplayName("AGG-4 이체는 어떤 값에도 영향 없음 — 픽스처 S 월간 KPI")
    void transfersDoNotCount() {
        Reports.Monthly m = Reports.monthly(DEC, fixtureS(), List.of(), DEC.atDay(31), 2_500_000);
        assertThat(m.kpi()).isEqualTo(new Kpi(8_000_000, 1_500_000, 2_500_000, 1_200_000));
        assertThat(m.goalMet()).isTrue(); // kept 4,300,000 ≥ 2,500,000
    }

    @Test
    @DisplayName("AGG-6 무지출: 기준일 이후는 빈칸, 변동 합이 환불로 음수인 날은 무지출")
    void noSpendDays() {
        Reports.Monthly m = Reports.monthly(DEC, fixtureS(), List.of(), DEC.atDay(9), 0);
        assertThat(m.calendar()).hasSize(31);
        assertThat(m.calendar().get(3).noSpend()).isFalse(); // 12-04 변동 1,250,000
        assertThat(m.calendar().get(4).noSpend()).isTrue(); // 12-05 환불 −50,000
        assertThat(m.calendar().get(8).future()).isFalse(); // 12-09 = 기준일
        assertThat(m.calendar().get(9).future()).isTrue(); // 12-10부터 빈칸
        assertThat(m.calendar().get(9).noSpend()).isFalse();
        assertThat(m.noSpendDays()).isEqualTo(8); // 1~9일 중 4일만 지출
    }

    @Test
    @DisplayName("월간 대분류 지출은 소비 대분류만, 전월과 함께, 지출 큰 순")
    void groupSpend() {
        List<ReportRow> prev = List.of(expense(DEC.minusMonths(1).atDay(3), Nature.VARIABLE, "의료비", 5, "병원", "카드", 30_000));
        Reports.Monthly m = Reports.monthly(DEC, fixtureS(), prev, DEC.atDay(31), 0);
        assertThat(m.groups()).containsExactly(
                new Reports.GroupSpend("주거비", 2_500_000, 0, 2_500_000),
                new Reports.GroupSpend("식비", 1_200_000, 0, 1_200_000),
                new Reports.GroupSpend("의료비", 0, 30_000, -30_000));
    }

    @Test
    @DisplayName("달력: 날마다 수입·지출(저축성+고정+변동, 환불 차감) 합계, 이체는 빠짐 / 수입 출처별 합계")
    void calendarIncomeAndExpense() {
        Reports.Monthly m = Reports.monthly(DEC, fixtureS(), List.of(), DEC.atDay(31), 0);
        assertThat(m.calendar().get(0).income()).isEqualTo(8_000_000);
        assertThat(m.calendar().get(1).expense()).isEqualTo(1_500_000); // 저축성
        assertThat(m.calendar().get(2).expense()).isEqualTo(2_500_000); // 고정
        assertThat(m.calendar().get(4).expense()).isEqualTo(-50_000); // 환불
        assertThat(m.calendar().get(5).expense()).isZero(); // 이체
        assertThat(m.incomeSources()).containsExactly(new Reports.IncomeSource("급여", 8_000_000, false));
    }

    @Test
    @DisplayName("AGG-10 연간 예측: 내역 11개월, avgKept 3,000,000, 올해 kept 30,000,000 → 연말 33,000,000, +1년 36,000,000, +3년 108,000,000")
    void projection() {
        List<ReportRow> rows = new ArrayList<>();
        for (int m = 1; m <= 10; m++) rows.add(income(LocalDate.of(2026, m, 25), 3_000_000));
        rows.add(transfer(LocalDate.of(2026, 11, 1), 500_000)); // 내역은 있지만 수입 없는 달 → avgKept에서 제외
        Reports.Yearly y = Reports.yearly(2026, rows, 2_500_000);

        assertThat(y.avgKept()).isEqualTo(3_000_000);
        assertThat(y.projection().monthsLeft()).isEqualTo(1);
        assertThat(y.projection().yearEnd()).isEqualTo(33_000_000);
        assertThat(y.projection().plus1y()).isEqualTo(36_000_000);
        assertThat(y.projection().plus3y()).isEqualTo(108_000_000);
        assertThat(y.projection().goal1y()).isEqualTo(30_000_000);
        assertThat(y.goalHit()).isEqualTo(10);
        assertThat(y.goalOf()).isEqualTo(10);
    }

    @Test
    @DisplayName("결산표: 수입·저축성(각 소분류 줄)·소비성 다음 소비 대분류를 순서대로, 내역 있는 달만 열로")
    void yearlyTable() {
        Reports.Yearly y = Reports.yearly(2026, fixtureS(), 0);
        assertThat(y.table()).extracting(Reports.TableRow::label)
                .containsExactly("수입", "급여", "저축성지출", "예/적금", "소비성지출", "주거비", "식비");
        assertThat(y.table().get(3).level()).isEqualTo("sub");
        assertThat(y.table().get(4).values()).containsOnlyKeys(12);
        assertThat(y.table().get(4).total()).isEqualTo(3_700_000);
        assertThat(y.avgConsumption()).isEqualTo(3_700_000);
    }

    @Test
    @DisplayName("정산 수입: 실수입·실제 부담 소비에서 빼고 비율도 그 기준, 모은 돈·잔액은 그대로")
    void settlementIncome() {
        // 월급 4,000,000 + 분담금 1,000,000(정산) / 원리금 2,000,000(고정) / 저축 1,000,000
        List<ReportRow> rows = List.of(
                income(DEC.atDay(25), 4_000_000),
                new ReportRow(DEC.atDay(10), TxKind.INCOME, Nature.INCOME, "수입", GroupType.INCOME, 0, "정산·분담", true, "KB", 1_000_000),
                expense(DEC.atDay(10), Nature.FIXED, "주거비", 2, "주담대 원리금", "KB", 2_000_000),
                expense(DEC.atDay(11), Nature.SAVING, "저축성지출", 1, "예/적금", "KB", 1_000_000));
        Kpi k = Reports.monthly(DEC, rows, List.of(), DEC.atDay(31), 0).kpi();

        assertThat(k.income()).isEqualTo(5_000_000);
        assertThat(k.settlement()).isEqualTo(1_000_000);
        assertThat(k.realIncome()).isEqualTo(4_000_000);
        assertThat(k.realConsumption()).isEqualTo(1_000_000);
        assertThat(k.kept()).isEqualTo(3_000_000); // 정산 없이 봐도 4,000,000 − 1,000,000
        assertThat(k.balance()).isEqualTo(2_000_000);
        assertThat(k.savingRate()).isEqualTo(0.25);
        assertThat(k.consumptionRate()).isEqualTo(0.25);

        Reports.Yearly y = Reports.yearly(2026, rows, 0);
        assertThat(y.incomeSources()).containsExactly(
                new Reports.IncomeSource("급여", 4_000_000, false), new Reports.IncomeSource("정산·분담", 1_000_000, true));
        assertThat(y.table()).extracting(Reports.TableRow::label)
                .containsExactly("수입", "급여", "정산·분담 (정산)", "저축성지출", "예/적금", "소비성지출", "주거비");
        assertThat(y.avgConsumption()).isEqualTo(1_000_000);
    }

    @Test
    @DisplayName("결산표 저축성 소분류 줄: 금액 큰 순, 달마다 그 소분류 합계")
    void yearlySavingSubRows() {
        List<ReportRow> rows = List.of(
                income(DEC.atDay(25), 3_000_000),
                expense(DEC.minusMonths(1).atDay(7), Nature.SAVING, "저축성지출", 1, "주택청약", "KB", 20_000),
                expense(DEC.minusMonths(1).atDay(9), Nature.SAVING, "저축성지출", 1, "예/적금", "KB", 500_000),
                expense(DEC.atDay(7), Nature.SAVING, "저축성지출", 1, "주택청약", "KB", 20_000),
                expense(DEC.atDay(9), Nature.SAVING, "저축성지출", 1, "예/적금", "KB", 500_000));
        Reports.Yearly y = Reports.yearly(2026, rows, 0);

        assertThat(y.table()).extracting(Reports.TableRow::label)
                .containsExactly("수입", "급여", "저축성지출", "예/적금", "주택청약", "소비성지출");
        assertThat(y.table().get(2).total()).isEqualTo(1_040_000);
        assertThat(y.table().get(3).values()).containsEntry(11, 500_000L).containsEntry(12, 500_000L);
        assertThat(y.table().get(4).total()).isEqualTo(40_000);
    }

    @Test
    @DisplayName("TOP 10: 같은 소분류명이 여러 대분류에 있으면 '소분류(대분류)'")
    void topSubcategoriesDisambiguates() {
        LocalDate d = DEC.atDay(1);
        Reports.Yearly y = Reports.yearly(2026, List.of(
                expense(d, Nature.VARIABLE, "식비", 1, "기타", "카드", 10_000),
                expense(d, Nature.VARIABLE, "생활용품비", 2, "기타", "카드", 20_000),
                expense(d, Nature.VARIABLE, "식비", 1, "커피숍", "현금", 5_000)), 0);
        assertThat(y.topSubcategories()).containsExactly(
                new Reports.Label("기타(생활용품비)", 20_000),
                new Reports.Label("기타(식비)", 10_000),
                new Reports.Label("커피숍", 5_000));
        assertThat(y.byPaymentMethod()).containsExactly(new Reports.Label("카드", 30_000), new Reports.Label("현금", 5_000));
    }
}
