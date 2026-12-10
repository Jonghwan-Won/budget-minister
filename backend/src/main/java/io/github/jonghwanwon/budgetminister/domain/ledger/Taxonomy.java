package io.github.jonghwanwon.budgetminister.domain.ledger;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * 한 가계부의 분류 체계(대분류·소분류). 목록 순서 = 화면 순서(대분류 sort_order → 소분류 sort_order).
 * 분류 적용 규칙은 05_엑셀가져오기_설계.md 3절 "분류 적용(set)".
 */
public final class Taxonomy {

    private final List<CategoryRef> categories;
    private final Map<UUID, CategoryRef> byId;

    public Taxonomy(List<CategoryRef> categories) {
        this.categories = List.copyOf(categories);
        this.byId = this.categories.stream().collect(Collectors.toMap(CategoryRef::id, Function.identity()));
    }

    public List<CategoryRef> categories() {
        return categories;
    }

    public Optional<CategoryRef> byId(UUID id) {
        return Optional.ofNullable(byId.get(id));
    }

    public Optional<CategoryRef> find(String groupName, String name) {
        return categories.stream()
                .filter(c -> c.groupName().equals(groupName) && c.name().equals(name))
                .findFirst();
    }

    /**
     * 대분류·소분류 이름으로 분류를 고른다. 소분류가 없으면 같은 대분류의 마지막 소분류,
     * 대분류도 없으면 폴백(기본 `기타 › 기타`, 그것도 없으면 마지막 소비 대분류의 첫 소분류).
     */
    public CategoryRef resolve(String groupName, String name, String fallbackGroup, String fallbackName) {
        return find(groupName, name)
                .or(() -> lastInGroup(groupName))
                .or(() -> find(fallbackGroup, fallbackName))
                .or(() -> lastInGroup(fallbackGroup))
                .orElseGet(this::lastConsumptionFirst);
    }

    private Optional<CategoryRef> lastInGroup(String groupName) {
        CategoryRef last = null;
        for (CategoryRef c : categories) {
            if (c.groupName().equals(groupName)) last = c;
        }
        return Optional.ofNullable(last);
    }

    private CategoryRef lastConsumptionFirst() {
        UUID lastGroup = null;
        for (CategoryRef c : categories) {
            if (c.groupType() == GroupType.CONSUMPTION) lastGroup = c.groupId();
        }
        UUID target = Objects.requireNonNull(lastGroup, "소비 대분류가 하나도 없음");
        return categories.stream().filter(c -> c.groupId().equals(target)).findFirst().orElseThrow();
    }
}
