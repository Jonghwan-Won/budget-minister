package io.github.jonghwanwon.budgetminister.domain.ledger;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

/** 항목 관리의 계산·계획(01장 FR-CAT, 02장 5·6절). 저장은 서비스가 한다. */
public final class CategoryPlans {

    /** 대분류·소분류 이름 최대 길이 */
    public static final int NAME_MAX = 30;

    public enum Direction {
        UP,
        DOWN;

        public static Direction fromApi(String value) {
            return value == null ? null : valueOf(value.toUpperCase(Locale.ROOT));
        }
    }

    private CategoryPlans() {}

    /**
     * 순서 바꾸기: 지금 순서(all)에서 id를 같은 무리(peers, id 포함) 안의 바로 위·아래 이웃과 맞바꾼 새 순서.
     * 무리 밖 항목의 자리는 그대로다. 맨 위에서 ↑, 맨 아래에서 ↓면 null(바꿀 것 없음, CAT-10).
     */
    public static List<UUID> move(List<UUID> all, Collection<UUID> peers, UUID id, Direction direction) {
        Set<UUID> group = new HashSet<>(peers);
        int at = all.indexOf(id);
        if (at < 0 || !group.contains(id)) throw new IllegalArgumentException("순서를 바꿀 항목이 목록에 없어요.");
        int step = direction == Direction.UP ? -1 : 1;
        int other = at + step;
        while (other >= 0 && other < all.size() && !group.contains(all.get(other))) other += step;
        if (other < 0 || other >= all.size()) return null;
        List<UUID> next = new ArrayList<>(all);
        next.set(at, all.get(other));
        next.set(other, id);
        return next;
    }

    /** 합치기 때 대상 대분류에 새로 만들 소분류 이름: 원본 순서대로, 대상에 같은 이름이 없는 것(CAT-6) */
    public static List<String> namesToCreate(List<String> source, Collection<String> target) {
        Set<String> have = new HashSet<>(target);
        List<String> out = new ArrayList<>();
        for (String name : source) {
            if (have.add(name)) out.add(name);
        }
        return out;
    }

    /** 새 소분류의 구분: 수입 → 수입, 저축성 → 저축성, 소비 → 변동(FR-CAT-06) */
    public static Nature defaultNature(GroupType type) {
        return switch (Objects.requireNonNull(type)) {
            case INCOME -> Nature.INCOME;
            case SAVING -> Nature.SAVING;
            case CONSUMPTION -> Nature.VARIABLE;
        };
    }

    /** 소분류 구분으로 쓸 수 있는지: 소비는 고정·변동만, 수입·저축성은 바꿀 수 없다(그 종류의 구분 하나뿐) */
    public static boolean allowsNature(GroupType type, Nature nature) {
        return switch (Objects.requireNonNull(type)) {
            case INCOME -> nature == Nature.INCOME;
            case SAVING -> nature == Nature.SAVING;
            case CONSUMPTION -> nature == Nature.FIXED || nature == Nature.VARIABLE;
        };
    }

    /** 앞뒤 공백을 뺀 이름. 비었거나 너무 길면 null */
    public static String cleanName(String name) {
        if (name == null) return null;
        String s = name.strip();
        return s.isEmpty() || s.length() > NAME_MAX ? null : s;
    }
}
