package io.github.jonghwanwon.budgetminister.application.ledger;

import io.github.jonghwanwon.budgetminister.application.CurrentUser;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.CategoryMapper;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.CategoryMapper.TreeRow;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** 내 개인 가계부의 분류 체계(대분류 → 소분류, 화면 순서)와 내역 건수 (06장 GET /categories, FR-CAT-01) */
@Service
public class CategoryQueryService {

    /** @param count 이 소분류의 내역 수 */
    public record CategoryItem(UUID id, String name, String nature, boolean settlement, int count) {}

    /** @param isProtected 수입·저축성지출(이름 변경·삭제 불가) · @param count 소분류 내역 수 합 */
    public record CategoryGroupView(
            UUID id, String name, String type, boolean isProtected, int count, List<CategoryItem> categories) {}

    private final CategoryMapper categories;
    private final CurrentUser me;

    public CategoryQueryService(CategoryMapper categories, CurrentUser me) {
        this.categories = categories;
        this.me = me;
    }

    @Transactional(readOnly = true)
    public List<CategoryGroupView> groups() {
        Map<UUID, List<TreeRow>> byGroup = new LinkedHashMap<>();
        for (TreeRow r : categories.selectTree(me.ledgerId())) {
            byGroup.computeIfAbsent(r.groupId(), id -> new ArrayList<>()).add(r);
        }
        List<CategoryGroupView> out = new ArrayList<>();
        for (List<TreeRow> rows : byGroup.values()) {
            TreeRow g = rows.getFirst();
            List<CategoryItem> items = rows.stream()
                    .map(r -> new CategoryItem(r.id(), r.name(), r.nature(), r.settlement(), r.count()))
                    .toList();
            int count = items.stream().mapToInt(CategoryItem::count).sum();
            out.add(new CategoryGroupView(g.groupId(), g.groupName(), g.groupType(), g.groupProtected(), count, items));
        }
        return out;
    }
}
