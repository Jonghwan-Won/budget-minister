package io.github.jonghwanwon.budgetminister.api;

import io.github.jonghwanwon.budgetminister.application.ApiException;
import io.github.jonghwanwon.budgetminister.application.ledger.MeService;
import io.github.jonghwanwon.budgetminister.application.ledger.MeService.MeView;
import io.github.jonghwanwon.budgetminister.application.ledger.TransactionQueryService;
import io.github.jonghwanwon.budgetminister.application.ledger.TransactionQueryService.MonthList;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** 내 정보와 내역 조회. 지금은 개인 가계부(ledger=me)만 — 그룹은 WBS 2.1-1 */
@RestController
@RequestMapping("/api/v1")
public class LedgerController {

    private final MeService me;
    private final TransactionQueryService transactions;

    public LedgerController(MeService me, TransactionQueryService transactions) {
        this.me = me;
        this.transactions = transactions;
    }

    @GetMapping("/me")
    public MeView me() {
        return me.me();
    }

    @GetMapping("/transactions")
    public MonthList transactions(@RequestParam String month) {
        YearMonth ym;
        try {
            ym = YearMonth.parse(month);
        } catch (DateTimeParseException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "month는 YYYY-MM 형식이에요.");
        }
        return transactions.month(ym);
    }

    /** 내역이 있는 달 목록(최근 순). 06장에는 없는 보조 API — 월 선택 목록용 */
    @GetMapping("/transactions/months")
    public List<String> months() {
        return transactions.months();
    }
}
