package io.github.jonghwanwon.budgetminister.api;

import io.github.jonghwanwon.budgetminister.application.ApiException;
import io.github.jonghwanwon.budgetminister.application.ledger.MeService;
import io.github.jonghwanwon.budgetminister.application.ledger.MeService.MeView;
import io.github.jonghwanwon.budgetminister.application.ledger.TransactionCommandService;
import io.github.jonghwanwon.budgetminister.application.ledger.TransactionQueryService;
import io.github.jonghwanwon.budgetminister.application.ledger.TransactionQueryService.MonthList;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** 내 정보와 내역 조회·직접 입력·수정·삭제. 지금은 개인 가계부(ledger=me)만 — 그룹은 WBS 2.1-1 */
@RestController
@RequestMapping("/api/v1")
public class LedgerController {

    private final MeService me;
    private final TransactionQueryService transactions;
    private final TransactionCommandService commands;

    public LedgerController(MeService me, TransactionQueryService transactions, TransactionCommandService commands) {
        this.me = me;
        this.transactions = transactions;
        this.commands = commands;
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

    /**
     * 직접 입력·수정 요청. 수정(PATCH)도 화면의 모든 칸을 다시 보낸다(부분 수정 아님).
     * 분류(categoryId) 또는 이체(asTransfer=true) 중 하나.
     */
    public record TxRequest(
            @NotNull LocalDate date, LocalTime time, UUID categoryId, boolean asTransfer, String nature,
            @Size(max = 500) String description, long amount, @Size(max = 200) String paymentMethod,
            @Size(max = 1000) String memo) {

        TransactionCommandService.Input toInput() {
            return new TransactionCommandService.Input(date, time, categoryId, asTransfer, nature, description, amount, paymentMethod, memo);
        }
    }

    @PostMapping("/transactions")
    @ResponseStatus(HttpStatus.CREATED)
    public TransactionCommandService.Created create(@Valid @RequestBody TxRequest req) {
        return commands.create(req.toInput());
    }

    /**
     * @param applyTo this(기본) · all(같은 내용 전체) · from(이 내역 날짜부터) — 같은 내용 내역의 분류·구분도 함께 바꿀 범위
     */
    @PatchMapping("/transactions/{id}")
    public TransactionCommandService.Updated update(
            @PathVariable UUID id, @Valid @RequestBody TxRequest req, @RequestParam(defaultValue = "this") String applyTo) {
        TransactionCommandService.ApplyTo scope = switch (applyTo) {
            case "this" -> TransactionCommandService.ApplyTo.THIS;
            case "all" -> TransactionCommandService.ApplyTo.ALL;
            case "from" -> TransactionCommandService.ApplyTo.FROM_THIS;
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "applyTo는 this · all · from 중 하나예요.");
        };
        return commands.update(id, req.toInput(), scope);
    }

    @DeleteMapping("/transactions/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        commands.delete(id);
    }

    /** 쓴 결제수단 목록(많이 쓴 순, "현금" 포함). 06장에는 없는 보조 API — 입력 칸 자동완성용 */
    @GetMapping("/transactions/payment-methods")
    public List<String> paymentMethods() {
        return transactions.paymentMethods();
    }

    /** 내역이 있는 달 목록(최근 순). 06장에는 없는 보조 API — 월 선택 목록용 */
    @GetMapping("/transactions/months")
    public List<String> months() {
        return transactions.months();
    }
}
