package io.github.jonghwanwon.budgetminister.application.ledger;

import io.github.jonghwanwon.budgetminister.application.CurrentUser;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.ImportMapper;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.ImportMapper.CategoryRow;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** 내 개인 가계부의 분류 체계(대분류 → 소분류, 화면 순서). 항목 관리 화면(WBS 2.3) 전까지는 읽기만 */
@Service
public class CategoryQueryService {

    public record CategoryItem(UUID id, String name, String nature) {}

    public record CategoryGroupView(UUID id, String name, String type, List<CategoryItem> categories) {}

    private final ImportMapper imports;
    private final CurrentUser me;

    public CategoryQueryService(ImportMapper imports, CurrentUser me) {
        this.imports = imports;
        this.me = me;
    }

    @Transactional(readOnly = true)
    public List<CategoryGroupView> groups() {
        Map<UUID, CategoryGroupView> groups = new LinkedHashMap<>();
        for (CategoryRow c : imports.selectTaxonomy(me.ledgerId())) {
            groups.computeIfAbsent(c.groupId(), id -> new CategoryGroupView(id, c.groupName(), c.groupType(), new ArrayList<>()))
                    .categories()
                    .add(new CategoryItem(c.id(), c.name(), c.nature()));
        }
        return List.copyOf(groups.values());
    }
}
