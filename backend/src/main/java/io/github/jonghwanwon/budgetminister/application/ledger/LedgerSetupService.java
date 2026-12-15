package io.github.jonghwanwon.budgetminister.application.ledger;

import io.github.jonghwanwon.budgetminister.domain.importing.Rule;
import io.github.jonghwanwon.budgetminister.domain.ledger.CategoryRef;
import io.github.jonghwanwon.budgetminister.domain.user.AuthProvider;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.LedgerMapper;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.LedgerMapper.CategoryGroupInsert;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.LedgerMapper.CategoryInsert;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.LedgerMapper.RuleInsert;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** 회원·로그인 수단과 개인 가계부(기본 분류 체계·규칙 포함)를 준비한다. 첫 로그인 때 개인 가계부 생성(WBS 2.1)의 바탕 */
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

    /**
     * 로그인 수단(provider, subject)으로 회원을 찾고, 없으면 회원과 로그인 수단을 함께 만든다.
     * 같은 이메일의 다른 수단과 자동으로 합치지 않는다(연결은 로그인한 상태에서 설정 화면으로 — 결정 2026-12-11).
     * 개인 가계부가 없으면 기본 분류 체계와 함께 만든다.
     *
     * @param email 제공자가 인증한 이메일(소문자로 저장). 허용 목록 검사는 호출하는 쪽(로그인 처리)에서 먼저 한다
     */
    @Transactional
    public UserLedger ensure(AuthProvider provider, String subject, String email, String name) {
        String normalizedEmail = email.strip().toLowerCase(Locale.ROOT);
        UUID userId = ledgers.findUserByIdentity(provider.db(), subject)
                .map(u -> {
                    ledgers.touchLogin(u.id(), provider.db());
                    return u.id();
                })
                .orElseGet(() -> {
                    UUID id = UUID.randomUUID();
                    ledgers.insertUser(id, normalizedEmail, name);
                    ledgers.insertIdentity(id, provider.db(), subject, normalizedEmail, true);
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
        Set<String> settlement = new HashSet<>();
        for (SeedData.SeedGroup sg : m.groups()) {
            for (SeedData.SeedCategory sc : sg.categories()) if (sc.settlement()) settlement.add(sg.name() + "›" + sc.name());
        }
        for (CategoryRef c : m.taxonomy().categories()) {
            int order = orderInGroup.merge(c.groupId(), 1, Integer::sum) - 1;
            categories.add(new CategoryInsert(
                    c.id(), c.groupId(), c.name(), c.nature().db(), order, settlement.contains(c.groupName() + "›" + c.name())));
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
