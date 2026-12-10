package io.github.jonghwanwon.budgetminister.domain.importing;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.jonghwanwon.budgetminister.domain.importing.ImportClassifier.Judgement;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

// 08_테스트시나리오.md 1절(A 첫 파일) · 2절(B 두 번째 파일)
class ImportClassifierTest {

    private final RowMapper mapper = ImportFixtures.defaultMapper();

    private List<Judgement> classify(List<RawRow> rows, List<ExistingImport> existing) {
        return ImportClassifier.classify(rows, rows.stream().map(mapper::map).toList(), existing);
    }

    /** A를 숨김 포함 전부 반영한 뒤의 가져온 내역 */
    private static List<ExistingImport> appliedA() {
        return ImportFixtures.rows("import-a.json").stream()
                .map(r -> new ExistingImport(UUID.randomUUID(), r.d(), r.t(), r.type(), r.cat(), r.raw(), r.pay(), r.desc()))
                .toList();
    }

    private static Map<ImportStatus, Long> counts(List<Judgement> js) {
        return js.stream().collect(Collectors.groupingBy(Judgement::status, Collectors.counting()));
    }

    @Test
    @DisplayName("A 첫 파일: 신규 13 · 제외 3 (완전히 같은 메가커피 2행도 둘 다 신규)")
    void firstFile() {
        List<Judgement> js = classify(ImportFixtures.rows("import-a.json"), List.of());
        assertThat(counts(js)).containsExactlyInAnyOrderEntriesOf(Map.of(ImportStatus.NEW, 13L, ImportStatus.EXCLUDED, 3L));
    }

    @Test
    @DisplayName("B 두 번째 파일: 중복 14 · 변경 1(쿠팡) · 의심 1(동네 식당) · 신규 2")
    void secondFile() {
        List<RawRow> rows = ImportFixtures.rows("import-b.json");
        List<ExistingImport> existing = appliedA();
        List<Judgement> js = classify(rows, existing);

        assertThat(counts(js)).containsExactlyInAnyOrderEntriesOf(Map.of(
                ImportStatus.DUPLICATE, 14L, ImportStatus.CHANGED, 1L, ImportStatus.SUSPECT, 1L, ImportStatus.NEW, 2L));
        assertThat(js.get(4).status()).isEqualTo(ImportStatus.CHANGED);
        assertThat(js.get(1).status()).isEqualTo(ImportStatus.SUSPECT);
        assertThat(js.get(1).existing().description()).isEqualTo("동네 식당");
        // 숨김으로 들어간 #4·#6·#7도 중복, 메가커피 2건은 순번대로 서로 다른 기존 내역과 짝
        assertThat(List.of(js.get(3), js.get(5), js.get(6))).allMatch(j -> j.status() == ImportStatus.DUPLICATE);
        assertThat(js.get(9).existing().id()).isNotEqualTo(js.get(10).existing().id());
        assertThat(js.stream().filter(j -> j.existing() != null).map(Judgement::existing).map(ExistingImport::id))
                .doesNotHaveDuplicates();
    }

    @Test
    @DisplayName("같은 파일을 다시 올리면 전부 중복")
    void sameFileAgainIsAllDuplicate() {
        List<Judgement> js = classify(ImportFixtures.rows("import-a.json"), appliedA());
        assertThat(js).allMatch(j -> j.status() == ImportStatus.DUPLICATE);
        assertThat(js.stream().map(j -> j.existing().id())).doesNotHaveDuplicates();
    }
}
