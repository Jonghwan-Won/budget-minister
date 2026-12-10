package io.github.jonghwanwon.budgetminister.domain.importing;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.jonghwanwon.budgetminister.domain.ledger.Nature;
import io.github.jonghwanwon.budgetminister.domain.ledger.TxKind;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

// 08_테스트시나리오.md 1절 픽스처 A (첫 파일 16행)
class RowMapperTest {

    private final RowMapper mapper = ImportFixtures.defaultMapper();
    private final List<RawRow> rows = ImportFixtures.rows("import-a.json");
    private final List<MappedRow> mapped = rows.stream().map(mapper::map).toList();

    private MappedRow row(int no) {
        return mapped.get(no - 1);
    }

    private static String path(MappedRow m) {
        return m.category().groupName() + "›" + m.category().name();
    }

    @Test
    @DisplayName("A#1 이체/대출: '화재'보다 '대출' 규칙이 먼저 — 주거비›주담대 원리금, 고정")
    void loanRuleBeforeFire() {
        assertThat(path(row(1))).isEqualTo("주거비›주담대 원리금");
        assertThat(row(1).nature()).isEqualTo(Nature.FIXED);
        assertThat(row(1).reason()).isEqualTo("규칙 “대출”");
        assertThat(row(1).amount()).isEqualTo(1_850_000);
    }

    @Test
    @DisplayName("A#2 규칙 없는 지출은 뱅샐 분류로")
    void banksaladMapping() {
        assertThat(path(row(2))).isEqualTo("식비›외식/배달");
        assertThat(row(2).reason()).isEqualTo("뱅샐 분류");
    }

    @Test
    @DisplayName("A#4·#6·#7 제외: 들어온 이체 · 카드대금(이중 집계) · 0원")
    void excludedRows() {
        assertThat(row(4).excludeReason()).isEqualTo("들어온 이체");
        assertThat(row(6).excludeReason()).isEqualTo("카드대금(이중 집계)");
        assertThat(row(7).excludeReason()).isEqualTo("0원");
        assertThat(List.of(row(4), row(6), row(7))).allMatch(m -> m.kind() == TxKind.TRANSFER);
    }

    @Test
    @DisplayName("A#8·#13·#14 이체도 출금이고 규칙이 맞으면 분류 — 관리비 · 적금 · DB손")
    void outgoingTransferWithRule() {
        assertThat(path(row(8))).isEqualTo("주거비›관리비");
        assertThat(path(row(13))).isEqualTo("저축성지출›예/적금");
        assertThat(row(13).nature()).isEqualTo(Nature.SAVING);
        assertThat(path(row(14))).isEqualTo("의료비›보험료");
        assertThat(row(14).nature()).isEqualTo(Nature.FIXED);
    }

    @Test
    @DisplayName("A#15 지출인데 금액이 +면 환불: 금액 −12,900, 근거 환불·취소")
    void refund() {
        assertThat(path(row(15))).isEqualTo("생활용품비›기타 생활용품");
        assertThat(row(15).amount()).isEqualTo(-12_900);
        assertThat(row(15).reason()).isEqualTo("환불·취소");
    }

    @Test
    @DisplayName("A 집계: 신규 13 · 제외 3, 고정 2,118,000 · 저축성 500,000 · 변동 122,600")
    void totals() {
        assertThat(mapped.stream().filter(MappedRow::excluded)).hasSize(3);
        assertThat(sum(Nature.FIXED)).isEqualTo(2_118_000);
        assertThat(sum(Nature.SAVING)).isEqualTo(500_000);
        assertThat(sum(Nature.VARIABLE)).isEqualTo(122_600);
        assertThat(mapped.stream().filter(MappedRow::needsReview)).isEmpty();
    }

    private long sum(Nature nature) {
        return mapped.stream().filter(m -> m.nature() == nature).mapToLong(MappedRow::amount).sum();
    }

    @Test
    @DisplayName("RULE-3 '메가박스'는 커피숍 아님 → 뱅샐 분류(문화/여가)")
    void megaboxIsNotCoffee() {
        MappedRow m = mapper.map(new RawRow(rows.getFirst().d(), null, "지출", "문화/여가", "메가박스", -15000, "현대카드", ""));
        assertThat(m.category().name()).isEqualTo("여가");
        assertThat(m.reason()).isEqualTo("뱅샐 분류");
    }

    @Test
    @DisplayName("매핑에 없는 뱅샐 대분류는 기타›기타, 근거 '미분류 · 확인 필요'")
    void unknownCategoryNeedsReview() {
        MappedRow m = mapper.map(new RawRow(rows.getFirst().d(), null, "지출", "알수없음", "어딘가", -1000, "현금", ""));
        assertThat(path(m)).isEqualTo("기타›기타");
        assertThat(m.needsReview()).isTrue();
    }
}
