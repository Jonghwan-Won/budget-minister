package io.github.jonghwanwon.budgetminister.application.importing;

import io.github.jonghwanwon.budgetminister.application.ApiException;
import io.github.jonghwanwon.budgetminister.application.CurrentUser;
import io.github.jonghwanwon.budgetminister.domain.importing.MatchType;
import io.github.jonghwanwon.budgetminister.domain.ledger.GroupType;
import io.github.jonghwanwon.budgetminister.domain.ledger.Nature;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.RuleMapper;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.RuleMapper.RuleView;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 분류 규칙 (02_도메인_규칙.md 4절, 05장 7절).
 * 사용자 규칙은 같은 키워드의 기존 규칙을 지우고 맨 앞에 넣는다. 규칙은 항상 내 개인 가계부에 쓴다.
 */
@Service
public class RuleService {

    public record Saved(UUID id) {}

    private final RuleMapper rules;
    private final CurrentUser me;

    public RuleService(RuleMapper rules, CurrentUser me) {
        this.rules = rules;
        this.me = me;
    }

    @Transactional(readOnly = true)
    public List<RuleView> list() {
        return rules.selectRules(me.ledgerId());
    }

    /**
     * @param keyword   다이얼로그에서 저장하면 내용 전체
     * @param matchType 생략하면 포함
     * @param nature    생략하면 소분류 구분을 따른다
     */
    @Transactional
    public Saved save(String keyword, String matchType, UUID categoryId, String nature) {
        UUID ledgerId = me.ledgerId();
        if (keyword == null || keyword.isBlank()) throw invalid("키워드를 비워 둘 수 없어요.");
        String groupType = rules.selectCategoryGroupType(ledgerId, categoryId);
        if (groupType == null) throw invalid("없는 분류예요.");
        Nature n = nature == null ? null : parse(nature);
        boolean income = GroupType.fromDb(groupType) == GroupType.INCOME;
        if (n != null && (n == Nature.INCOME) != income) throw invalid("분류와 구분이 맞지 않아요.");

        rules.deleteUserRuleByKeyword(ledgerId, keyword);
        Integer min = rules.selectMinUserPriority(ledgerId);
        UUID id = UUID.randomUUID();
        rules.insertUserRule(
                id, ledgerId, keyword, matchTypeOf(matchType).db(), categoryId,
                n == null ? null : n.db(), min == null ? 0 : min - 1, me.userId());
        return new Saved(id);
    }

    @Transactional
    public void delete(UUID id) {
        if (rules.deleteRule(me.ledgerId(), id) == 0) {
            throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "규칙을 찾지 못했어요.");
        }
    }

    private static MatchType matchTypeOf(String value) {
        try {
            return MatchType.fromDb(value);
        } catch (IllegalArgumentException e) {
            throw invalid("매칭 방식은 contains · equals · prefix 중 하나예요.");
        }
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
