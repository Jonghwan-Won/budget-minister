package io.github.jonghwanwon.budgetminister.application.ledger;

import io.github.jonghwanwon.budgetminister.application.ApiException;
import io.github.jonghwanwon.budgetminister.application.CurrentUser;
import io.github.jonghwanwon.budgetminister.domain.ledger.CategoryPlans;
import io.github.jonghwanwon.budgetminister.domain.ledger.CategoryPlans.Direction;
import io.github.jonghwanwon.budgetminister.domain.ledger.GroupType;
import io.github.jonghwanwon.budgetminister.domain.ledger.Nature;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.CategoryMapper;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.CategoryMapper.CategoryRow;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.CategoryMapper.GroupRow;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 항목 관리: 대분류·소분류 추가·이름·순서·구분·삭제·합치기 (01장 FR-CAT-02~08, 02장 5·6절, 06장 2.5~2.7).
 * 내 개인 가계부에만 쓴다. 요청 하나 = 트랜잭션 하나.
 * 예산(budget_version·budget_override)은 예산 기능 때 다룬다 — 지금은 대분류를 지우면 그 예산 이력도 함께 지워진다(on delete cascade).
 */
@Service
public class CategoryCommandService {

    public record Created(UUID id) {}

    /** @param affectedTransactions 구분이 함께 바뀐 내역 수(구분을 바꾼 경우만, 아니면 0) */
    public record CategoryUpdated(int affectedTransactions) {}

    public record Deleted(int movedTransactions) {}

    public record Merged(int movedTransactions, List<String> createdCategories) {}

    private final CategoryMapper categories;
    private final CurrentUser me;

    public CategoryCommandService(CategoryMapper categories, CurrentUser me) {
        this.categories = categories;
        this.me = me;
    }

    // ===== 대분류

    /** 대분류 추가(FR-CAT-02): 소비 또는 저축성. 소분류 "기타" 하나를 함께 만든다 */
    @Transactional
    public Created createGroup(String rawName, String rawType) {
        GroupType type = parseType(rawType);
        if (type == GroupType.INCOME) throw invalid("수입 대분류는 더 만들 수 없어요.");
        String name = groupName(rawName, null);
        UUID id = UUID.randomUUID();
        categories.insertGroup(id, me.ledgerId(), name, type.db(), categories.selectMaxGroupSort(me.ledgerId()) + 1);
        categories.insertCategory(UUID.randomUUID(), id, "기타", CategoryPlans.defaultNature(type).db(), 0);
        return new Created(id);
    }

    /** 대분류 이름 바꾸기(FR-CAT-03). 내역·규칙·예산은 id로 가리키므로 이 행만 바뀐다 */
    @Transactional
    public void renameGroup(UUID id, String rawName) {
        GroupRow g = editableGroup(id);
        categories.updateGroupName(me.ledgerId(), g.id(), groupName(rawName, g.id()));
    }

    /** 대분류 순서(FR-CAT-04): 같은 종류 안에서 한 칸. 끝이면 그대로 */
    @Transactional
    public void moveGroup(UUID id, String rawDirection) {
        Direction direction = parseDirection(rawDirection);
        GroupRow g = group(id);
        List<GroupRow> all = categories.selectGroups(me.ledgerId());
        List<UUID> peers = all.stream().filter(x -> x.type().equals(g.type())).map(GroupRow::id).toList();
        List<UUID> next = CategoryPlans.move(all.stream().map(GroupRow::id).toList(), peers, id, direction);
        if (next == null) return;
        for (int i = 0; i < next.size(); i++) categories.updateGroupSort(me.ledgerId(), next.get(i), i);
    }

    /** 대분류 그냥 삭제(FR-CAT-05): 내역·정기 항목이 없을 때만. 소분류와 그 분류 규칙도 함께 지워진다 */
    @Transactional
    public void deleteGroup(UUID id) {
        GroupRow g = editableGroup(id);
        int used = categories.countGroupTransactions(me.ledgerId(), g.id()) + categories.countGroupRecurring(me.ledgerId(), g.id());
        if (used > 0) {
            throw new ApiException(
                    HttpStatus.CONFLICT, "CATEGORY_IN_USE", "내역이 있어 그냥 지울 수 없어요. 다른 대분류로 합쳐 주세요.", Map.of("count", used));
        }
        categories.deleteGroupCategories(me.ledgerId(), g.id());
        categories.deleteGroup(me.ledgerId(), g.id());
    }

    /**
     * 대분류 합치고 삭제(FR-CAT-05, 02장 5절): 원본 소분류마다 대상의 같은 이름 소분류로(없으면 만듦) 내역·규칙·정기 항목·보기 조건을 옮기고
     * 원본 대분류를 지운다. 내역의 구분은 그대로(같은 종류끼리만 합친다).
     */
    @Transactional
    public Merged mergeGroup(UUID id, UUID targetId) {
        GroupRow source = editableGroup(id);
        GroupRow target = group(targetId);
        if (source.id().equals(target.id())) throw invalid("같은 대분류로는 합칠 수 없어요.");
        if (!source.type().equals(target.type())) {
            throw new ApiException(HttpStatus.CONFLICT, "TYPE_MISMATCH", "같은 종류의 대분류로만 합칠 수 있어요.");
        }
        List<CategoryRow> from = categories.selectCategories(me.ledgerId(), source.id());
        List<CategoryRow> into = categories.selectCategories(me.ledgerId(), target.id());
        Map<String, UUID> byName = new HashMap<>();
        into.forEach(c -> byName.put(c.name(), c.id()));
        List<String> created = CategoryPlans.namesToCreate(
                from.stream().map(CategoryRow::name).toList(), byName.keySet());
        int sort = categories.selectMaxCategorySort(target.id());
        GroupType targetType = GroupType.fromDb(target.type());
        for (CategoryRow c : from) {
            if (byName.containsKey(c.name())) continue;
            UUID newId = UUID.randomUUID();
            String nature = targetType == GroupType.CONSUMPTION ? c.nature() : CategoryPlans.defaultNature(targetType).db();
            categories.insertCategory(newId, target.id(), c.name(), nature, ++sort);
            byName.put(c.name(), newId);
        }
        int moved = 0;
        for (CategoryRow c : from) {
            UUID to = byName.get(c.name());
            moved += categories.moveTransactions(me.ledgerId(), c.id(), to, null, me.userId());
            categories.moveRules(me.ledgerId(), c.id(), to);
            categories.moveRecurring(me.ledgerId(), c.id(), to);
            categories.copyViewFilters(c.id(), to, target.id());
        }
        categories.copyGroupViewFilters(source.id(), target.id());
        categories.deleteGroupCategories(me.ledgerId(), source.id());
        categories.deleteGroup(me.ledgerId(), source.id());
        return new Merged(moved, created);
    }

    // ===== 소분류

    /** 소분류 추가(FR-CAT-06): 구분은 대분류 종류의 기본값(소비 → 변동) */
    @Transactional
    public Created createCategory(UUID groupId, String rawName) {
        GroupRow g = group(groupId);
        String name = categoryName(g.id(), rawName, null);
        UUID id = UUID.randomUUID();
        Nature nature = CategoryPlans.defaultNature(GroupType.fromDb(g.type()));
        categories.insertCategory(id, g.id(), name, nature.db(), categories.selectMaxCategorySort(g.id()) + 1);
        return new Created(id);
    }

    /**
     * 소분류 이름·구분 바꾸기(FR-CAT-06·08). 구분을 바꾸면 이 소분류에서 이전 구분이던 내역만 새 구분으로 바뀐다(02장 2절 5번).
     * 수입 대분류의 소분류도 이름은 바꿀 수 있다(보호는 대분류 이름·삭제만).
     */
    @Transactional
    public CategoryUpdated updateCategory(UUID id, String rawName, String rawNature) {
        CategoryRow c = category(id);
        if (rawName != null) categories.updateCategoryName(c.id(), categoryName(c.groupId(), rawName, c.id()));
        if (rawNature == null) return new CategoryUpdated(0);
        Nature nature = parseNature(rawNature);
        if (!CategoryPlans.allowsNature(GroupType.fromDb(c.groupType()), nature)) {
            throw new ApiException(HttpStatus.CONFLICT, "TYPE_MISMATCH", "소비 소분류만 고정·변동을 바꿀 수 있어요.");
        }
        if (nature.db().equals(c.nature())) return new CategoryUpdated(0);
        categories.updateCategoryNature(c.id(), nature.db());
        return new CategoryUpdated(
                categories.updateTransactionNature(me.ledgerId(), c.id(), c.nature(), nature.db(), me.userId()));
    }

    /** 소분류 순서: 같은 대분류 안에서 한 칸 */
    @Transactional
    public void moveCategory(UUID id, String rawDirection) {
        Direction direction = parseDirection(rawDirection);
        CategoryRow c = category(id);
        List<UUID> all = categories.selectCategories(me.ledgerId(), c.groupId()).stream().map(CategoryRow::id).toList();
        List<UUID> next = CategoryPlans.move(all, all, id, direction);
        if (next == null) return;
        for (int i = 0; i < next.size(); i++) categories.updateCategorySort(next.get(i), i);
    }

    /**
     * 소분류 (옮기고) 삭제(FR-CAT-07, 06장 2.7). 대분류의 마지막 소분류는 못 지운다.
     * 내역·정기 항목이 있으면 같은 종류의 다른 소분류(moveTo)로 옮겨야 하고, 옮긴 내역의 구분은 대상 소분류 구분이 된다.
     * 규칙·보기 조건도 moveTo가 있으면 옮기고, 없으면 소분류와 함께 지워진다.
     */
    @Transactional
    public Deleted deleteCategory(UUID id, UUID moveTo) {
        CategoryRow c = category(id);
        if (categories.selectCategories(me.ledgerId(), c.groupId()).size() <= 1) {
            throw new ApiException(HttpStatus.CONFLICT, "LAST_CATEGORY", "대분류에 소분류가 하나는 있어야 해요.");
        }
        int moved = 0;
        if (moveTo == null) {
            int used = categories.countTransactions(me.ledgerId(), c.id()) + categories.countRecurring(me.ledgerId(), c.id());
            if (used > 0) {
                throw new ApiException(
                        HttpStatus.CONFLICT, "CATEGORY_IN_USE", "내역이 있어 옮길 소분류를 골라야 해요.", Map.of("count", used));
            }
        } else {
            CategoryRow to = category(moveTo);
            if (to.id().equals(c.id())) throw invalid("지우는 소분류로는 옮길 수 없어요.");
            if (!to.groupType().equals(c.groupType())) {
                throw new ApiException(HttpStatus.CONFLICT, "TYPE_MISMATCH", "같은 종류의 소분류로만 옮길 수 있어요.");
            }
            moved = categories.moveTransactions(me.ledgerId(), c.id(), to.id(), to.nature(), me.userId());
            categories.moveRules(me.ledgerId(), c.id(), to.id());
            categories.moveRecurring(me.ledgerId(), c.id(), to.id());
            categories.copyViewFilters(c.id(), to.id(), to.groupId());
        }
        categories.deleteCategory(c.id());
        return new Deleted(moved);
    }

    // ===== 공통

    private GroupRow group(UUID id) {
        GroupRow g = categories.selectGroup(me.ledgerId(), id);
        if (g == null) throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "대분류를 찾을 수 없어요.");
        return g;
    }

    private GroupRow editableGroup(UUID id) {
        GroupRow g = group(id);
        if (g.isProtected()) {
            throw new ApiException(HttpStatus.CONFLICT, "PROTECTED_GROUP", "수입·저축성지출은 이름을 바꾸거나 지울 수 없어요.");
        }
        return g;
    }

    private CategoryRow category(UUID id) {
        CategoryRow c = categories.selectCategory(me.ledgerId(), id);
        if (c == null) throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "소분류를 찾을 수 없어요.");
        return c;
    }

    private String groupName(String raw, UUID exceptId) {
        String name = cleanName(raw);
        if (categories.countGroupName(me.ledgerId(), name, exceptId) > 0) {
            throw new ApiException(HttpStatus.CONFLICT, "GROUP_NAME_DUPLICATE", "같은 이름의 대분류가 이미 있어요.");
        }
        return name;
    }

    private String categoryName(UUID groupId, String raw, UUID exceptId) {
        String name = cleanName(raw);
        if (categories.countCategoryName(groupId, name, exceptId) > 0) {
            throw new ApiException(HttpStatus.CONFLICT, "CATEGORY_NAME_DUPLICATE", "같은 이름의 소분류가 이미 있어요.");
        }
        return name;
    }

    private static String cleanName(String raw) {
        String name = CategoryPlans.cleanName(raw);
        if (name == null) throw invalid("이름은 1~" + CategoryPlans.NAME_MAX + "자로 입력해 주세요.");
        return name;
    }

    private static GroupType parseType(String raw) {
        try {
            GroupType t = GroupType.fromDb(raw);
            if (t == null) throw invalid("종류를 확인해 주세요.");
            return t;
        } catch (IllegalArgumentException e) {
            throw invalid("종류를 확인해 주세요.");
        }
    }

    private static Nature parseNature(String raw) {
        try {
            Nature n = Nature.fromDb(raw);
            if (n == null) throw invalid("구분을 확인해 주세요.");
            return n;
        } catch (IllegalArgumentException e) {
            throw invalid("구분을 확인해 주세요.");
        }
    }

    private static Direction parseDirection(String raw) {
        try {
            Direction d = Direction.fromApi(raw);
            if (d == null) throw invalid("방향(up·down)을 확인해 주세요.");
            return d;
        } catch (IllegalArgumentException e) {
            throw invalid("방향(up·down)을 확인해 주세요.");
        }
    }

    private static ApiException invalid(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", message);
    }
}
