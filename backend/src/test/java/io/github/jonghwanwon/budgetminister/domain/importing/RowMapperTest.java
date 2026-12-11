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
    private final List<MappedRow> mapped = mapper.mapAll(rows);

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
    @DisplayName("A#6·#7 제외: 카드대금(이중 집계) · 0원")
    void excludedRows() {
        assertThat(row(6).excludeReason()).isEqualTo("카드대금(이중 집계)");
        assertThat(row(7).excludeReason()).isEqualTo("0원");
        assertThat(List.of(row(6), row(7))).allMatch(m -> m.kind() == TxKind.TRANSFER);
    }

    @Test
    @DisplayName("A#4 짝 없는 들어온 이체는 수입›기타 수입, 분류 필요")
    void unpairedIncomingTransferIsIncome() {
        assertThat(row(4).kind()).isEqualTo(TxKind.INCOME);
        assertThat(path(row(4))).isEqualTo("수입›기타 수입");
        assertThat(row(4).amount()).isEqualTo(500_000);
        assertThat(row(4).needsReview()).isTrue();
    }

    @Test
    @DisplayName("짝 없는 나간 이체는 기타›기타 지출, 분류 필요")
    void unpairedOutgoingTransferIsExpense() {
        MappedRow m = mapper.mapAll(List.of(transfer("10:00", -45_000, "이체", "홍길동"))).getFirst();
        assertThat(m.kind()).isEqualTo(TxKind.EXPENSE);
        assertThat(path(m)).isEqualTo("기타›기타");
        assertThat(m.amount()).isEqualTo(45_000);
        assertThat(m.needsReview()).isTrue();
    }

    @Test
    @DisplayName("같은 날·같은 금액·반대 부호 이체 한 쌍은 둘 다 내 계좌 간 이체로 제외")
    void ownTransferPair() {
        List<MappedRow> m = mapper.mapAll(List.of(
                transfer("09:00", -1_000_000, "이체", "B통장"),
                transfer("09:01", 1_000_000, "이체", "A통장")));
        assertThat(m).allMatch(x -> x.excluded() && RowMapper.OWN_TRANSFER.equals(x.excludeReason()));
        assertThat(m).allMatch(x -> x.amount() == 1_000_000);
    }

    @Test
    @DisplayName("적금처럼 출금이 분류된 짝은 출금은 저축성 그대로, 입금만 내 계좌 간 이체")
    void classifiedOutgoingKeepsCategory() {
        List<MappedRow> m = mapper.mapAll(List.of(
                transfer("18:28", -500_000, "저축", "적금14001(5)"),
                transfer("18:28", 500_000, "이체", "KB 입출금통장")));
        assertThat(path(m.get(0))).isEqualTo("저축성지출›예/적금");
        assertThat(m.get(1).excludeReason()).isEqualTo(RowMapper.OWN_TRANSFER);
    }

    @Test
    @DisplayName("짝 후보가 여럿이면 시각이 가장 가까운 입금과 짝, 남은 입금은 수입")
    void pairsClosestTime() {
        List<MappedRow> m = mapper.mapAll(List.of(
                transfer("08:00", 30_000, "이체", "먼 입금"),
                transfer("12:00", -30_000, "이체", "출금"),
                transfer("12:05", 30_000, "이체", "가까운 입금")));
        assertThat(m.get(0).kind()).isEqualTo(TxKind.INCOME);
        assertThat(m.get(1).excludeReason()).isEqualTo(RowMapper.OWN_TRANSFER);
        assertThat(m.get(2).excludeReason()).isEqualTo(RowMapper.OWN_TRANSFER);
    }

    @Test
    @DisplayName("날짜가 다르면 짝이 아님")
    void differentDayIsNotPair() {
        RawRow out = transfer("23:59", -20_000, "이체", "출금");
        RawRow in = new RawRow(out.d().plusDays(1), out.t(), "이체", "이체", "입금", 20_000, "", "");
        List<MappedRow> m = mapper.mapAll(List.of(out, in));
        assertThat(m.get(0).kind()).isEqualTo(TxKind.EXPENSE);
        assertThat(m.get(1).kind()).isEqualTo(TxKind.INCOME);
    }

    private RawRow transfer(String time, long raw, String cat, String desc) {
        return new RawRow(rows.getFirst().d(), java.time.LocalTime.parse(time), "이체", cat, desc, raw, "KB 입출금통장", "");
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
    @DisplayName("A 집계: 신규 14 · 제외 2, 고정 2,118,000 · 저축성 500,000 · 변동 122,600 · 수입 500,000(분류 필요 1)")
    void totals() {
        assertThat(mapped.stream().filter(MappedRow::excluded)).hasSize(2);
        assertThat(sum(Nature.FIXED)).isEqualTo(2_118_000);
        assertThat(sum(Nature.SAVING)).isEqualTo(500_000);
        assertThat(sum(Nature.VARIABLE)).isEqualTo(122_600);
        assertThat(sum(Nature.INCOME)).isEqualTo(500_000);
        assertThat(mapped.stream().filter(MappedRow::needsReview)).containsExactly(row(4));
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
    @DisplayName("AI 구독 결제는 기본 규칙으로 통신비›구독서비스(고정) — 뱅샐 미분류여도")
    void subscriptionRules() {
        for (String desc : List.of("OPENAI *CHATGPT SUBSCR", "ANTHROPIC", "Claude.ai subscription")) {
            MappedRow m = mapper.map(new RawRow(rows.getFirst().d(), null, "지출", "미분류", desc, -29000, "현대카드", ""));
            assertThat(path(m)).as(desc).isEqualTo("통신비›구독서비스");
            assertThat(m.nature()).isEqualTo(Nature.FIXED);
        }
    }

    @Test
    @DisplayName("매핑에 없는 뱅샐 대분류는 기타›기타, 근거 '미분류 · 확인 필요'")
    void unknownCategoryNeedsReview() {
        MappedRow m = mapper.map(new RawRow(rows.getFirst().d(), null, "지출", "알수없음", "어딘가", -1000, "현금", ""));
        assertThat(path(m)).isEqualTo("기타›기타");
        assertThat(m.needsReview()).isTrue();
    }
}
