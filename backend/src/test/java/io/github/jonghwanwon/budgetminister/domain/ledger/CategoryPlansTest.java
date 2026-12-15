package io.github.jonghwanwon.budgetminister.domain.ledger;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.jonghwanwon.budgetminister.domain.ledger.CategoryPlans.Direction;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

// 08_테스트시나리오.md CAT-6, CAT-9, CAT-10 + 01장 FR-CAT-04·06·08
class CategoryPlansTest {

    private static final UUID INCOME = UUID.randomUUID();
    private static final UUID FOOD = UUID.randomUUID();
    private static final UUID HOUSE = UUID.randomUUID();
    private static final UUID SAVING = UUID.randomUUID();
    private static final UUID TRAVEL = UUID.randomUUID();

    /** 화면 순서: 수입, 식비(소비), 저축성지출, 주거비(소비), 여행(소비) */
    private static final List<UUID> ALL = List.of(INCOME, FOOD, SAVING, HOUSE, TRAVEL);
    private static final List<UUID> CONSUMPTION = List.of(FOOD, HOUSE, TRAVEL);

    @Test
    @DisplayName("같은 종류 안에서 한 칸 위로: 사이의 다른 종류는 자리를 지킨다")
    void moveUpSkipsOtherTypes() {
        assertThat(CategoryPlans.move(ALL, CONSUMPTION, HOUSE, Direction.UP))
                .containsExactly(INCOME, HOUSE, SAVING, FOOD, TRAVEL);
    }

    @Test
    @DisplayName("한 칸 아래로")
    void moveDown() {
        assertThat(CategoryPlans.move(ALL, CONSUMPTION, HOUSE, Direction.DOWN))
                .containsExactly(INCOME, FOOD, SAVING, TRAVEL, HOUSE);
    }

    @Test
    @DisplayName("CAT-10: 맨 위에서 ↑, 맨 아래에서 ↓는 변화 없음")
    void moveAtEdge() {
        assertThat(CategoryPlans.move(ALL, CONSUMPTION, FOOD, Direction.UP)).isNull();
        assertThat(CategoryPlans.move(ALL, CONSUMPTION, TRAVEL, Direction.DOWN)).isNull();
    }

    @Test
    @DisplayName("CAT-6: 합칠 때 대상에 없는 소분류 이름만 원본 순서대로 만든다")
    void namesToCreate() {
        List<String> honeymoon = List.of("교통비", "숙박비", "투어", "시장/마트", "외식/배달", "기타");
        List<String> culture = List.of("영화/공연", "교통비", "기타");
        assertThat(CategoryPlans.namesToCreate(honeymoon, culture))
                .containsExactly("숙박비", "투어", "시장/마트", "외식/배달");
    }

    @Test
    @DisplayName("CAT-9: 새 소분류 구분 — 소비는 변동, 저축성은 저축성, 수입은 수입")
    void defaultNature() {
        assertThat(CategoryPlans.defaultNature(GroupType.CONSUMPTION)).isEqualTo(Nature.VARIABLE);
        assertThat(CategoryPlans.defaultNature(GroupType.SAVING)).isEqualTo(Nature.SAVING);
        assertThat(CategoryPlans.defaultNature(GroupType.INCOME)).isEqualTo(Nature.INCOME);
    }

    @Test
    @DisplayName("FR-CAT-08: 구분은 소비 소분류만 고정·변동으로 바꿀 수 있다")
    void allowsNature() {
        assertThat(CategoryPlans.allowsNature(GroupType.CONSUMPTION, Nature.FIXED)).isTrue();
        assertThat(CategoryPlans.allowsNature(GroupType.CONSUMPTION, Nature.SAVING)).isFalse();
        assertThat(CategoryPlans.allowsNature(GroupType.SAVING, Nature.FIXED)).isFalse();
        assertThat(CategoryPlans.allowsNature(GroupType.INCOME, Nature.INCOME)).isTrue();
    }

    @Test
    @DisplayName("이름: 앞뒤 공백을 빼고, 비었거나 30자를 넘으면 쓸 수 없다")
    void cleanName() {
        assertThat(CategoryPlans.cleanName("  육아 ")).isEqualTo("육아");
        assertThat(CategoryPlans.cleanName("   ")).isNull();
        assertThat(CategoryPlans.cleanName("가".repeat(31))).isNull();
    }
}
