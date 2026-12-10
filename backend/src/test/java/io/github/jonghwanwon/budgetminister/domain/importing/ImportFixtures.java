package io.github.jonghwanwon.budgetminister.domain.importing;

import io.github.jonghwanwon.budgetminister.application.ledger.SeedData;
import java.io.InputStream;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** 08_테스트시나리오.md 가져오기 픽스처(src/test/resources/fixtures)와 기본 분류 체계 */
final class ImportFixtures {

    static final SeedData SEED = new SeedData();

    private ImportFixtures() {}

    /** 기본 분류·규칙으로 만든 mapRow */
    static RowMapper defaultMapper() {
        SeedData.Materialized m = SEED.materialize();
        return new RowMapper(m.taxonomy(), m.rules(), SEED.mapping());
    }

    static List<RawRow> rows(String file) {
        try (InputStream in = ImportFixtures.class.getResourceAsStream("/fixtures/" + file)) {
            JsonNode root = JsonMapper.builder().build().readTree(in);
            List<RawRow> rows = new ArrayList<>();
            for (JsonNode n : root) {
                rows.add(new RawRow(
                        LocalDate.parse(n.get("d").asString()), LocalTime.parse(n.get("t").asString()),
                        n.get("type").asString(), n.get("cat").asString(), n.get("desc").asString(),
                        n.get("raw").asLong(), n.get("pay").asString(), n.get("memo").asString()));
            }
            return rows;
        } catch (Exception e) {
            throw new IllegalStateException(file, e);
        }
    }
}
