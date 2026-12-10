package io.github.jonghwanwon.budgetminister.application.ledger;

import io.github.jonghwanwon.budgetminister.domain.importing.Rule;
import io.github.jonghwanwon.budgetminister.domain.ledger.CategoryRef;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.LedgerMapper;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.LedgerMapper.CategoryGroupInsert;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.LedgerMapper.CategoryInsert;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.LedgerMapper.RuleInsert;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** 사용자와 개인 가계부(기본 분류 체계·규칙 포함)를 준비한다. 첫 로그인 때 개인 가계부 생성(WBS 2.1)의 바탕 */
@Service
public class LedgerSetupService {

    private static final Logger log = LoggerFactory.getLogger(LedgerSetupService.class);

    public record UserLedger(UUID userId, UUID ledgerId) {}

    private final LedgerMapper ledgers;
    private final SeedData seed;

    public LedgerSetupService(LedgerMapper ledgers, SeedData seed) {
        this.ledgers = ledgers;
        this.seed = seed;
    }

    /** google_sub로 사용자를 찾고, 없으면 만든다. 개인 가계부가 없으면 기본 분류 체계와 함께 만든다 */
    @Transactional
    public UserLedger ensure(String googleSub, String email, String name) {
        UUID userId = ledgers.findUserByGoogleSub(googleSub)
                .map(LedgerMapper.UserRow::id)
                .orElseGet(() -> {
                    UUID id = UUID.randomUUID();
                    ledgers.insertUser(id, googleSub, email, name);
                    return id;
                });
        UUID ledgerId = ledgers.findPersonalLedger(userId)
                .map(LedgerMapper.LedgerRow::id)
                .orElseGet(() -> createPersonalLedger(userId, "내 가계부"));
        return new UserLedger(userId, ledgerId);
    }

    private UUID createPersonalLedger(UUID userId, String name) {
        UUID ledgerId = UUID.randomUUID();
        ledgers.insertPersonalLedger(ledgerId, userId, name);

        SeedData.Materialized m = seed.materialize();
        List<CategoryGroupInsert> groups = new ArrayList<>();
        List<CategoryInsert> categories = new ArrayList<>();
        Map<UUID, Integer> orderInGroup = new HashMap<>();
        int g = 0;
        for (SeedData.SeedGroup sg : m.groups()) {
            groups.add(new CategoryGroupInsert(m.groupIds().get(sg.name()), sg.name(), sg.type().db(), sg.isProtected(), g++));
        }
        for (CategoryRef c : m.taxonomy().categories()) {
            int order = orderInGroup.merge(c.groupId(), 1, Integer::sum) - 1;
            categories.add(new CategoryInsert(c.id(), c.groupId(), c.name(), c.nature().db(), order));
        }
        List<RuleInsert> rules = new ArrayList<>();
        int p = 0;
        for (Rule r : m.rules()) {
            rules.add(new RuleInsert(UUID.randomUUID(), r.keyword(), r.matchType().db(), r.categoryId(), p++));
        }
        ledgers.insertCategoryGroups(ledgerId, groups);
        ledgers.insertCategories(categories);
        ledgers.insertRules(ledgerId, userId, rules);
        log.info("개인 가계부 생성: 대분류 {}개, 소분류 {}개, 규칙 {}개", groups.size(), categories.size(), rules.size());
        return ledgerId;
    }
}
