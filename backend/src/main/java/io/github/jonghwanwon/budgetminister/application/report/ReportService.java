package io.github.jonghwanwon.budgetminister.application.report;

import io.github.jonghwanwon.budgetminister.application.CurrentUser;
import io.github.jonghwanwon.budgetminister.domain.ledger.GroupType;
import io.github.jonghwanwon.budgetminister.domain.ledger.Nature;
import io.github.jonghwanwon.budgetminister.domain.ledger.TxKind;
import io.github.jonghwanwon.budgetminister.domain.report.ReportRow;
import io.github.jonghwanwon.budgetminister.domain.report.Reports;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.ReportMapper;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** 월간·연간 화면 데이터 (06_API_명세.md 2.3·2.4, 지금은 개인 가계부만). 계산은 domain.report.Reports */
@Service
public class ReportService {

    private final ReportMapper reports;
    private final CurrentUser me;
    private final Clock clock;

    public ReportService(ReportMapper reports, CurrentUser me, Clock clock) {
        this.reports = reports;
        this.me = me;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public Reports.Monthly monthly(YearMonth month) {
        UUID ledgerId = me.ledgerId();
        LocalDate today = LocalDate.now(clock);
        LocalDate last = reports.selectLastDate(ledgerId);
        LocalDate cutoff = last == null || today.isBefore(last) ? today : last;
        return Reports.monthly(
                month, rows(ledgerId, month.atDay(1), month.plusMonths(1).atDay(1)),
                rows(ledgerId, month.minusMonths(1).atDay(1), month.atDay(1)), cutoff, reports.selectGoal(ledgerId));
    }

    /** 한 달 요약(내역 화면 위) — 월간과 같은 재료·계산 */
    @Transactional(readOnly = true)
    public Reports.Summary summary(YearMonth month) {
        return Reports.summary(rows(me.ledgerId(), month.atDay(1), month.plusMonths(1).atDay(1)));
    }

    @Transactional(readOnly = true)
    public Reports.Yearly yearly(int year) {
        UUID ledgerId = me.ledgerId();
        return Reports.yearly(year, rows(ledgerId, LocalDate.of(year, 1, 1), LocalDate.of(year + 1, 1, 1)), reports.selectGoal(ledgerId));
    }

    private List<ReportRow> rows(UUID ledgerId, LocalDate from, LocalDate to) {
        return reports.selectSums(ledgerId, from, to).stream()
                .map(r -> new ReportRow(
                        r.txDate(), TxKind.fromDb(r.kind()), Nature.fromDb(r.nature()), r.groupName(), GroupType.fromDb(r.groupType()),
                        r.groupSort() == null ? 0 : r.groupSort(), r.categoryName(), r.settlement(), r.paymentMethod(), r.amount()))
                .toList();
    }
}
