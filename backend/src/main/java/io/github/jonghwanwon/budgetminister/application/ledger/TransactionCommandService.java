package io.github.jonghwanwon.budgetminister.application.ledger;

import io.github.jonghwanwon.budgetminister.application.ApiException;
import io.github.jonghwanwon.budgetminister.application.CurrentUser;
import io.github.jonghwanwon.budgetminister.domain.ledger.GroupType;
import io.github.jonghwanwon.budgetminister.domain.ledger.Nature;
import io.github.jonghwanwon.budgetminister.domain.ledger.TxKind;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.TransactionMapper;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.TransactionMapper.CategoryInfo;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.TransactionMapper.OwnTx;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.TransactionMapper.TxWrite;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 내역 직접 입력·수정·삭제 (01장 FR-LED-05·06, 06장 POST·PATCH·DELETE /transactions).
 * 항상 내 개인 가계부에만 쓴다. 그룹에 반영(sharedToGroup)은 그룹 기능(WBS 2.1-1) 때 추가.
 */
@Service
public class TransactionCommandService {

    static final String DEFAULT_PAYMENT = "현금";
    static final String MANUALLY_EXCLUDED = "직접 제외";
    static final String MANUALLY_DELETED = "직접 삭제";
    /** 금액 상한(절대값, 11자리). 화면 TX_LIMITS.amountDigits와 같은 값 */
    static final long MAX_AMOUNT = 99_999_999_999L;

    /**
     * 입력값. 분류(categoryId) 또는 이체(asTransfer) 중 하나.
     *
     * @param nature 지출의 구분(saving·fixed·variable). 비우면 소분류 구분을 따른다
     * @param amount 원 단위. 직접 입력은 양수, 수정 때는 가져온 환불(음수)도 그대로 둘 수 있다
     */
    public record Input(
            LocalDate date, LocalTime time, UUID categoryId, boolean asTransfer, String nature, String description,
            long amount, String paymentMethod, String memo) {}

    public record Created(UUID id) {}

    private final TransactionMapper transactions;
    private final CurrentUser me;

    public TransactionCommandService(TransactionMapper transactions, CurrentUser me) {
        this.transactions = transactions;
        this.me = me;
    }

    @Transactional
    public Created create(Input in) {
        if (in.amount() <= 0) throw invalid("금액은 0보다 커야 해요.");
        UUID id = UUID.randomUUID();
        transactions.insertManual(me.ledgerId(), me.userId(), toWrite(id, in));
        return new Created(id);
    }

    /** 수정 범위: 이 내역만 / 같은 내용 전체 / 이 내역 날짜부터(포함) 같은 내용 */
    public enum ApplyTo { THIS, ALL, FROM_THIS }

    /** @param alsoUpdated 이 내역 말고 함께 바꾼 내역 수 */
    public record Updated(int alsoUpdated) {}

    /**
     * 내역 하나를 고치고, applyTo가 ALL·FROM_THIS면 내용이 똑같은 다른 내역의 분류·구분(이체 포함)도 같게 바꾼다.
     * 날짜·금액·메모 등 다른 칸은 이 내역만 바뀐다. 한 트랜잭션.
     */
    @Transactional
    public Updated update(UUID id, Input in, ApplyTo applyTo) {
        own(id);
        if (in.amount() == 0) throw invalid("금액을 입력해 주세요.");
        TxWrite w = toWrite(id, in);
        transactions.updateTx(me.ledgerId(), me.userId(), w);
        if (applyTo == null || applyTo == ApplyTo.THIS) return new Updated(0);
        if (w.description().isEmpty()) throw invalid("내용이 비어 있으면 같은 내용 내역을 찾을 수 없어요.");
        LocalDate from = applyTo == ApplyTo.FROM_THIS ? w.txDate() : null;
        return new Updated(transactions.updateSameDescription(me.ledgerId(), me.userId(), w, from));
    }

    /** 직접 입력한 내역은 지우고, 가져온 내역은 숨긴다(다시 가져와도 새 내역으로 안 잡히게) */
    @Transactional
    public void delete(UUID id) {
        OwnTx tx = own(id);
        if (tx.imported()) transactions.hideTx(me.ledgerId(), me.userId(), id, MANUALLY_DELETED);
        else transactions.deleteTx(me.ledgerId(), id);
    }

    private OwnTx own(UUID id) {
        OwnTx tx = transactions.selectOwn(me.ledgerId(), id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "내역을 찾지 못했어요."));
        if (TxKind.fromDb(tx.kind()) == TxKind.HIDDEN) {
            throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "내역을 찾지 못했어요.");
        }
        return tx;
    }

    private TxWrite toWrite(UUID id, Input in) {
        if (in.date() == null) throw invalid("날짜를 입력해 주세요.");
        if (Math.abs(in.amount()) > MAX_AMOUNT) throw invalid("금액은 11자리(999억 원대)까지 입력할 수 있어요.");
        String description = in.description() == null ? "" : in.description().strip();
        String payment = in.paymentMethod() == null || in.paymentMethod().isBlank() ? DEFAULT_PAYMENT : in.paymentMethod().strip();
        String memo = in.memo() == null || in.memo().isBlank() ? null : in.memo().strip();
        LocalTime time = in.time() == null ? LocalTime.MIDNIGHT : in.time();

        if (in.asTransfer()) {
            return new TxWrite(id, in.date(), time, TxKind.TRANSFER.db(), null, null, MANUALLY_EXCLUDED, description, in.amount(), payment, memo);
        }
        if (in.categoryId() == null) throw invalid("분류를 골라 주세요.");
        CategoryInfo c = transactions.selectCategory(me.ledgerId(), in.categoryId())
                .orElseThrow(() -> invalid("없는 분류예요."));
        if (GroupType.fromDb(c.groupType()) == GroupType.INCOME) {
            if (in.nature() != null && parse(in.nature()) != Nature.INCOME) throw invalid("수입 분류의 구분은 수입이에요.");
            return new TxWrite(id, in.date(), time, TxKind.INCOME.db(), Nature.INCOME.db(), in.categoryId(), null, description, in.amount(), payment, memo);
        }
        Nature nature = in.nature() == null ? Nature.fromDb(c.nature()) : parse(in.nature());
        if (nature == Nature.INCOME) throw invalid("지출 분류에 수입 구분을 쓸 수 없어요.");
        return new TxWrite(id, in.date(), time, TxKind.EXPENSE.db(), nature.db(), in.categoryId(), null, description, in.amount(), payment, memo);
    }

    private static Nature parse(String value) {
        try {
            return Nature.fromDb(value);
        } catch (IllegalArgumentException e) {
            throw invalid("구분 값이 올바르지 않아요.");
        }
    }

    private static ApiException invalid(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", message);
    }
}
