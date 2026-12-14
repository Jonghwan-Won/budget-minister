package io.github.jonghwanwon.budgetminister.domain.report;

import io.github.jonghwanwon.budgetminister.domain.ledger.GroupType;
import io.github.jonghwanwon.budgetminister.domain.ledger.Nature;
import io.github.jonghwanwon.budgetminister.domain.ledger.TxKind;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.function.Function;
import java.util.function.Predicate;

/**
 * 월간·연간 화면 집계 (02_도메인_규칙.md 3절). 개인 가계부 기준.
 * 예산·정기 항목·메모는 아직 없다(해당 기능 때 추가).
 */
public final class Reports {

    private Reports() {}

    public record Label(String label, long amount) {}

    // ---------------------------------------------------------------- 월간

    /**
     * @param income   그날 수입 합계
     * @param expense  그날 지출 합계(저축성 + 고정 + 변동, 환불은 음수라 차감됨)
     * @param variable 그날 변동지출(무지출 판정 기준)
     */
    public record Day(LocalDate date, long income, long expense, long variable, boolean noSpend, boolean future) {}

    /** 소비 대분류별 지출(고정+변동)과 전월 같은 대분류 지출. diff = spent − prevSpent */
    public record GroupSpend(String name, long spent, long prevSpent, long diff) {}

    /** 한 기간 요약: KPI와 수입 소분류(출처)별 합계 */
    public record Summary(Kpi kpi, List<IncomeSource> incomeSources) {}

    public static Summary summary(List<ReportRow> rows) {
        return new Summary(ReportRow.kpiOf(rows), incomeSources(rows));
    }

    public record Monthly(
            YearMonth month, Kpi kpi, List<IncomeSource> incomeSources, long goal, int noSpendDays, List<Day> calendar,
            List<GroupSpend> groups) {

        public boolean goalMet() {
            return kpi.kept() >= goal;
        }
    }

    /**
     * @param rows     그 달 행
     * @param prevRows 전월 행
     * @param cutoff   무지출 기준일 = min(오늘, 가계부 마지막 내역 날짜). 이후 날은 빈칸
     */
    public static Monthly monthly(YearMonth month, List<ReportRow> rows, List<ReportRow> prevRows, LocalDate cutoff, long goal) {
        Map<LocalDate, Long> variableByDay = sumBy(rows, r -> r.nature() == Nature.VARIABLE, ReportRow::date);
        Map<LocalDate, Long> incomeByDay = sumBy(rows, ReportRow::income, ReportRow::date);
        Map<LocalDate, Long> expenseByDay = sumBy(rows, r -> r.kind() == TxKind.EXPENSE, ReportRow::date);
        List<Day> calendar = new ArrayList<>();
        int noSpend = 0;
        for (int d = 1; d <= month.lengthOfMonth(); d++) {
            LocalDate date = month.atDay(d);
            long variable = variableByDay.getOrDefault(date, 0L);
            boolean future = date.isAfter(cutoff);
            boolean ok = !future && variable <= 0;
            if (ok) noSpend++;
            calendar.add(new Day(date, incomeByDay.getOrDefault(date, 0L), expenseByDay.getOrDefault(date, 0L), variable, ok, future));
        }

        Predicate<ReportRow> spending = r -> r.kind() == TxKind.EXPENSE && r.groupType() == GroupType.CONSUMPTION;
        Map<String, Long> spent = sumBy(rows, spending, ReportRow::groupName);
        Map<String, Long> prev = sumBy(prevRows, spending, ReportRow::groupName);
        Set<String> names = new HashSet<>(spent.keySet());
        names.addAll(prev.keySet());
        List<GroupSpend> groups = names.stream()
                .map(n -> {
                    long s = spent.getOrDefault(n, 0L);
                    long p = prev.getOrDefault(n, 0L);
                    return new GroupSpend(n, s, p, s - p);
                })
                .filter(g -> g.spent() != 0 || g.prevSpent() != 0)
                .sorted(Comparator.comparingLong(GroupSpend::spent).reversed().thenComparing(GroupSpend::name))
                .toList();

        return new Monthly(month, ReportRow.kpiOf(rows), incomeSources(rows), goal, noSpend, calendar, groups);
    }

    // ---------------------------------------------------------------- 연간

    public record MonthTotal(int month, boolean hasData, long income, long saving, long fixed, long variable, long kept) {}

    public record TableRow(String label, String level, Map<Integer, Long> values, long total, long avg) {}

    public record Projection(int monthsLeft, long yearEnd, long plus1y, long plus3y, long plus5y, long goal1y) {}

    /** 수입 소분류별 합계. settlement = 정산 성격(실수입에서 뺌) */
    public record IncomeSource(String label, long amount, boolean settlement) {}

    public record Yearly(
            int year, long goal, Kpi totals, long avgConsumption, long avgKept, int goalHit, int goalOf,
            List<MonthTotal> months, List<TableRow> table, List<IncomeSource> incomeSources, List<Label> topSubcategories,
            List<Label> byPaymentMethod, Projection projection) {}

    public static Yearly yearly(int year, List<ReportRow> rows, long goal) {
        Map<Integer, List<ReportRow>> byMonth = new TreeMap<>();
        for (ReportRow r : rows) byMonth.computeIfAbsent(r.date().getMonthValue(), k -> new ArrayList<>()).add(r);

        List<MonthTotal> months = new ArrayList<>();
        for (int m = 1; m <= 12; m++) {
            List<ReportRow> l = byMonth.getOrDefault(m, List.of());
            Kpi k = ReportRow.kpiOf(l);
            months.add(new MonthTotal(m, !l.isEmpty(), k.income(), k.saving(), k.fixed(), k.variable(), k.kept()));
        }
        List<MonthTotal> active = months.stream().filter(MonthTotal::hasData).toList();
        List<MonthTotal> withIncome = active.stream().filter(m -> m.income() > 0).toList();
        Kpi totals = ReportRow.kpiOf(rows);
        long avgKept = withIncome.isEmpty() ? 0 : Math.round(withIncome.stream().mapToLong(MonthTotal::kept).average().orElse(0));
        // 정산을 받은 만큼은 남이 낸 지출이라 실제 부담 소비 기준
        long avgConsumption = Math.round((double) totals.realConsumption() / Math.max(1, active.size()));
        int hit = (int) withIncome.stream().filter(m -> m.kept() >= goal).count();

        List<Integer> cols = active.stream().map(MonthTotal::month).toList();
        List<TableRow> table = new ArrayList<>();
        table.add(row("수입", "head", rows, cols, ReportRow::income));
        // 수입 아래에 소분류(출처)별 줄. 금액 큰 순, 정산 성격은 이름 뒤에 표시
        List<IncomeSource> incomeSources = incomeSources(rows);
        for (IncomeSource s : incomeSources) {
            String name = s.label();
            table.add(row(s.settlement() ? name + " (정산)" : name, "sub", rows, cols, r -> r.income() && name.equals(r.categoryName())));
        }
        table.add(row("저축성지출", "head", rows, cols, r -> r.nature() == Nature.SAVING));
        // 저축성 아래에도 소분류(주택청약·예/적금 …)별 줄. 금액 큰 순
        top(sumBy(rows, r -> r.nature() == Nature.SAVING, Reports::savingLabel), Integer.MAX_VALUE).stream()
                .map(l -> row(l.label(), "sub", rows, cols, r -> r.nature() == Nature.SAVING && l.label().equals(savingLabel(r))))
                .forEach(table::add);
        table.add(row("소비성지출", "head", rows, cols, ReportRow::consumption));
        Map<String, Integer> groupOrder = new HashMap<>();
        for (ReportRow r : rows) {
            if (r.kind() == TxKind.EXPENSE && r.groupType() == GroupType.CONSUMPTION) groupOrder.putIfAbsent(r.groupName(), r.groupSort());
        }
        groupOrder.entrySet().stream()
                .sorted(Map.Entry.<String, Integer>comparingByValue().thenComparing(Map.Entry.comparingByKey()))
                .map(e -> row(e.getKey(), "group", rows, cols,
                        r -> r.kind() == TxKind.EXPENSE && r.groupType() == GroupType.CONSUMPTION && e.getKey().equals(r.groupName())))
                .filter(t -> t.total() != 0)
                .forEach(table::add);

        int monthsLeft = 12 - active.size();
        Projection projection = new Projection(
                monthsLeft, totals.kept() + avgKept * Math.max(0, monthsLeft), avgKept * 12, avgKept * 36, avgKept * 60, goal * 12);
        return new Yearly(
                year, goal, totals, avgConsumption, avgKept, hit, withIncome.size(), months, table, incomeSources,
                topSubcategories(rows), top(sumBy(rows, ReportRow::consumption, r -> blankTo(r.paymentMethod(), "(결제수단 없음)")), 8),
                projection);
    }

    /** 수입을 소분류(출처)별로 묶는다. 0원은 빼고 금액 큰 순 */
    private static List<IncomeSource> incomeSources(List<ReportRow> rows) {
        Map<String, Long> sums = new HashMap<>();
        Set<String> settlement = new HashSet<>();
        for (ReportRow r : rows) {
            if (!r.income()) continue;
            sums.merge(r.categoryName(), r.amount(), Long::sum);
            if (r.settlement()) settlement.add(r.categoryName());
        }
        return sums.entrySet().stream()
                .filter(e -> e.getValue() != 0)
                .map(e -> new IncomeSource(e.getKey(), e.getValue(), settlement.contains(e.getKey())))
                .sorted(Comparator.comparingLong(IncomeSource::amount).reversed().thenComparing(IncomeSource::label))
                .toList();
    }

    /** 소비성 내역을 소분류명으로 묶는다. 같은 소분류명이 여러 대분류에 있으면 "소분류(대분류)" */
    private static List<Label> topSubcategories(List<ReportRow> rows) {
        Map<String, Set<String>> groupsOfName = new HashMap<>();
        for (ReportRow r : rows) {
            if (r.consumption()) groupsOfName.computeIfAbsent(r.categoryName(), k -> new HashSet<>()).add(r.groupName());
        }
        return top(sumBy(rows, ReportRow::consumption,
                r -> groupsOfName.get(r.categoryName()).size() > 1 ? r.categoryName() + "(" + r.groupName() + ")" : r.categoryName()), 10);
    }

    private static TableRow row(String label, String level, List<ReportRow> rows, List<Integer> cols, Predicate<ReportRow> f) {
        Map<Integer, Long> values = new LinkedHashMap<>();
        for (int c : cols) values.put(c, 0L);
        for (ReportRow r : rows) {
            int m = r.date().getMonthValue();
            if (values.containsKey(m) && f.test(r)) values.merge(m, r.amount(), Long::sum);
        }
        long total = values.values().stream().mapToLong(Long::longValue).sum();
        return new TableRow(label, level, values, total, cols.isEmpty() ? 0 : Math.round((double) total / cols.size()));
    }

    private static List<Label> top(Map<String, Long> sums, int n) {
        return sums.entrySet().stream()
                .map(e -> new Label(e.getKey(), e.getValue()))
                .filter(l -> l.amount() != 0)
                .sorted(Comparator.comparingLong(Label::amount).reversed().thenComparing(Label::label))
                .limit(n)
                .toList();
    }

    private static <K> Map<K, Long> sumBy(List<ReportRow> rows, Predicate<ReportRow> f, Function<ReportRow, K> key) {
        Map<K, Long> map = new HashMap<>();
        for (ReportRow r : rows) {
            if (f.test(r)) map.merge(key.apply(r), r.amount(), Long::sum);
        }
        return map;
    }

    private static String savingLabel(ReportRow r) {
        return blankTo(r.categoryName(), "(분류 없음)");
    }

    private static String blankTo(String s, String fallback) {
        return s == null || s.isBlank() ? fallback : s;
    }
}
