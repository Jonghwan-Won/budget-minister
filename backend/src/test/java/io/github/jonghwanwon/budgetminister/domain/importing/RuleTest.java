package io.github.jonghwanwon.budgetminister.domain.importing;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

// 08_테스트시나리오.md 4절 RULE-1 · RULE-2 (02_도메인_규칙.md 4절 매칭·정규화)
class RuleTest {

    private static Rule rule(String keyword, MatchType type) {
        return new Rule(keyword, type, UUID.randomUUID(), null);
    }

    @Test
    @DisplayName("RULE-1 KT(일치): 'KT' 맞음 · 'KTX' 아님 · 'SKT' 아님 · ' kt ' 맞음")
    void equalsRule() {
        Rule kt = rule("KT", MatchType.EQUALS);
        assertThat(kt.matches("KT")).isTrue();
        assertThat(kt.matches("KTX")).isFalse();
        assertThat(kt.matches("SKT")).isFalse();
        assertThat(kt.matches(" kt ")).isTrue();
    }

    @Test
    @DisplayName("RULE-2 'CU '(시작): 'CU 역삼점' 맞음 · 'CUCKOO' 아님 · 'cu  강남' 맞음")
    void prefixRuleKeepsTrailingSpace() {
        Rule cu = rule("CU ", MatchType.PREFIX);
        assertThat(cu.matches("CU 역삼점")).isTrue();
        assertThat(cu.matches("CUCKOO")).isFalse();
        assertThat(cu.matches("cu  강남")).isTrue();
    }

    @Test
    @DisplayName("포함 규칙은 전각·대소문자를 정규화해 비교")
    void containsNormalizes() {
        Rule r = rule("스타벅스", MatchType.CONTAINS);
        assertThat(r.matches("스타벅스 강남점")).isTrue();
        assertThat(rule("lg u", MatchType.CONTAINS).matches("ＬＧ Ｕ+ 통신요금")).isTrue();
    }
}
