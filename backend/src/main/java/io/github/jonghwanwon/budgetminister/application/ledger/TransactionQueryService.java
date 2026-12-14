package io.github.jonghwanwon.budgetminister.application.ledger;

import io.github.jonghwanwon.budgetminister.application.CurrentUser;
import io.github.jonghwanwon.budgetminister.application.report.ReportService;
import io.github.jonghwanwon.budgetminister.domain.report.Kpi;
import io.github.jonghwanwon.budgetminister.domain.report.Reports;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.TransactionMapper;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** 내 개인 가계부의 월별 내역 목록과 합계 (06_API_명세.md 2.1, 개인 범위만) */
@Service
public class TransactionQueryService {

    public record CategoryView(UUID id, String name, UUID groupId, String groupName) {}

    public record Item(
            UUID id, boolean mine, LocalDate date, LocalTime time, String kind, String nature, CategoryView category,
            String excludeReason, String description, long amount, long discount, String paymentMethod, String memo,
            String source) {}

    /** 내역 화면 위 요약. 월간 요약과 같은 값(정산 포함)과 수입 출처별 합계 */
    public record Summary(
            long income, long consumption, long saving, long fixed, long variable, long balance, long kept,
            long settlement, long realIncome, long realConsumption, List<Reports.IncomeSource> incomeSources) {}

    public record MonthList(Summary summary, List<Item> items) {}

    private final TransactionMapper transactions;
    private final ReportService reports;
    private final CurrentUser me;

    public TransactionQueryService(TransactionMapper transactions, ReportService reports, CurrentUser me) {
        this.transactions = transactions;
        this.reports = reports;
        this.me = me;
    }

    @Transactional(readOnly = true)
    public MonthList month(YearMonth month) {
        UUID ledgerId = me.ledgerId();
        LocalDate from = month.atDay(1);
        LocalDate to = month.plusMonths(1).atDay(1);
        Reports.Summary s = reports.summary(month);
        Kpi kpi = s.kpi();
        List<Item> items = transactions.selectList(ledgerId, from, to).stream()
                .map(r -> new Item(
                        r.id(), true, r.txDate(), r.txTime(), r.kind(), r.nature(),
                        r.categoryId() == null ? null : new CategoryView(r.categoryId(), r.categoryName(), r.groupId(), r.groupName()),
                        r.excludeReason(), r.description(), r.amount(), r.discount(), r.paymentMethod(),
                        r.memo() == null ? "" : r.memo(), r.source()))
                .toList();
        return new MonthList(new Summary(
                kpi.income(), kpi.consumption(), kpi.saving(), kpi.fixed(), kpi.variable(), kpi.balance(), kpi.kept(),
                kpi.settlement(), kpi.realIncome(), kpi.realConsumption(), s.incomeSources()), items);
    }

    /** 결제수단 자동완성 목록. 아직 아무것도 없어도 "현금"은 항상 넣는다 */
    @Transactional(readOnly = true)
    public List<String> paymentMethods() {
        List<String> used = transactions.selectPaymentMethods(me.ledgerId(), 100);
        if (used.contains("현금")) return used;
        List<String> withCash = new ArrayList<>(used);
        withCash.add("현금");
        return withCash;
    }

    @Transactional(readOnly = true)
    public List<String> months() {
        return transactions.selectMonths(me.ledgerId());
    }
}
