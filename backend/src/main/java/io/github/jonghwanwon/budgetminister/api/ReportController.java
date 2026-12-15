package io.github.jonghwanwon.budgetminister.api;

import io.github.jonghwanwon.budgetminister.application.ApiException;
import io.github.jonghwanwon.budgetminister.application.report.ReportService;
import io.github.jonghwanwon.budgetminister.domain.report.Kpi;
import io.github.jonghwanwon.budgetminister.domain.report.Reports;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** 월간·연간 집계 (06_API_명세.md 2.3·2.4). 지금은 개인 가계부만, 예산·정기 항목·메모는 해당 기능 때 추가 */
@RestController
@RequestMapping("/api/v1/reports")
public class ReportController {

    public record KpiView(
            long income, long saving, long fixed, long variable, long consumption, long balance, long kept,
            long settlement, long realIncome, long realConsumption, double savingRate, double consumptionRate) {

        static KpiView of(Kpi k) {
            return new KpiView(k.income(), k.saving(), k.fixed(), k.variable(), k.consumption(), k.balance(), k.kept(),
                    k.settlement(), k.realIncome(), k.realConsumption(), k.savingRate(), k.consumptionRate());
        }
    }

    public record MonthlyKpi(KpiView totals, int noSpendDays, long goal, boolean goalMet) {}

    public record MonthlyView(
            String month, MonthlyKpi kpi, List<Reports.IncomeSource> incomeSources, List<Reports.Day> calendar,
            List<Reports.GroupSpend> groups) {}

    public record Headline(long avgConsumption, long avgKept) {}

    public record GoalHit(int hit, int of) {}

    public record YearlyView(
            int year, long goal, KpiView totals, Headline headline, GoalHit goalHit, List<Reports.MonthTotal> months,
            List<Reports.TableRow> table, List<Reports.IncomeSource> incomeSources, List<Reports.Label> topSubcategories,
            List<Reports.Label> byPaymentMethod, Reports.Projection projection) {}

    private final ReportService reports;

    public ReportController(ReportService reports) {
        this.reports = reports;
    }

    @GetMapping("/monthly")
    public MonthlyView monthly(@RequestParam String month) {
        YearMonth ym;
        try {
            ym = YearMonth.parse(month);
        } catch (DateTimeParseException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "month는 YYYY-MM 형식이에요.");
        }
        Reports.Monthly m = reports.monthly(ym);
        return new MonthlyView(
                m.month().toString(), new MonthlyKpi(KpiView.of(m.kpi()), m.noSpendDays(), m.goal(), m.goalMet()),
                m.incomeSources(), m.calendar(), m.groups());
    }

    @GetMapping("/yearly")
    public YearlyView yearly(@RequestParam int year) {
        if (year < 2000 || year > 2100) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "연도가 올바르지 않아요.");
        }
        Reports.Yearly y = reports.yearly(year);
        return new YearlyView(
                y.year(), y.goal(), KpiView.of(y.totals()), new Headline(y.avgConsumption(), y.avgKept()),
                new GoalHit(y.goalHit(), y.goalOf()), y.months(), y.table(), y.incomeSources(), y.topSubcategories(), y.byPaymentMethod(),
                y.projection());
    }
}
