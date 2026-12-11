package io.github.jonghwanwon.budgetminister.application.ledger;

import io.github.jonghwanwon.budgetminister.domain.importing.BanksaladMapping;
import io.github.jonghwanwon.budgetminister.domain.importing.BanksaladMapping.Target;
import io.github.jonghwanwon.budgetminister.domain.importing.MatchType;
import io.github.jonghwanwon.budgetminister.domain.importing.Rule;
import io.github.jonghwanwon.budgetminister.domain.ledger.CategoryRef;
import io.github.jonghwanwon.budgetminister.domain.ledger.GroupType;
import io.github.jonghwanwon.budgetminister.domain.ledger.Nature;
import io.github.jonghwanwon.budgetminister.domain.ledger.Taxonomy;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * 기본 분류 체계·규칙·뱅샐 매핑 (resources/seed/*.json, 원본은 budget-minister-docs/seed).
 * 새 개인 가계부를 만들 때와 가져오기 단위 테스트가 같은 데이터를 쓴다.
 */
public final class SeedData {

    public record SeedGroup(String name, GroupType type, boolean isProtected, List<SeedCategory> categories) {}

    /** @param settlement 정산 성격 수입(categories.json 세 번째 값 "settlement") — 결산의 실수입에서 뺀다 */
    public record SeedCategory(String name, Nature nature, boolean settlement) {}

    public record SeedRule(String keyword, String groupName, String categoryName, MatchType matchType) {}

    /** 새 id를 붙인 기본 분류 체계와 규칙 — DB에 넣거나 테스트에서 바로 쓴다 */
    public record Materialized(Taxonomy taxonomy, List<Rule> rules, List<SeedGroup> groups, Map<String, UUID> groupIds) {}

    private final List<SeedGroup> groups;
    private final List<SeedRule> rules;
    private final BanksaladMapping mapping;

    public SeedData() {
        JsonMapper json = JsonMapper.builder().build();
        this.groups = readGroups(read(json, "categories.json"));
        this.rules = readRules(read(json, "rules.json"));
        this.mapping = readMapping(read(json, "banksalad_mapping.json"));
    }

    public List<SeedGroup> groups() {
        return groups;
    }

    public List<SeedRule> rules() {
        return rules;
    }

    public BanksaladMapping mapping() {
        return mapping;
    }

    public Materialized materialize() {
        List<CategoryRef> categories = new ArrayList<>();
        Map<String, UUID> groupIds = new LinkedHashMap<>();
        for (SeedGroup g : groups) {
            UUID groupId = UUID.randomUUID();
            groupIds.put(g.name(), groupId);
            for (SeedCategory c : g.categories()) {
                categories.add(new CategoryRef(UUID.randomUUID(), groupId, g.name(), g.type(), c.name(), c.nature()));
            }
        }
        Taxonomy taxonomy = new Taxonomy(categories);
        List<Rule> ruleList = rules.stream()
                .flatMap(r -> taxonomy.find(r.groupName(), r.categoryName()).stream()
                        .map(c -> new Rule(r.keyword(), r.matchType(), c.id(), null)))
                .toList();
        return new Materialized(taxonomy, ruleList, groups, groupIds);
    }

    private static JsonNode read(JsonMapper json, String file) {
        try (InputStream in = SeedData.class.getResourceAsStream("/seed/" + file)) {
            if (in == null) throw new IllegalStateException("시드 파일 없음: " + file);
            return json.readTree(in);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static List<SeedGroup> readGroups(JsonNode root) {
        List<SeedGroup> result = new ArrayList<>();
        for (JsonNode g : root.get("groups")) {
            List<SeedCategory> cats = new ArrayList<>();
            for (JsonNode c : g.get("categories")) {
                boolean settlement = c.size() > 2 && "settlement".equals(c.get(2).asString());
                cats.add(new SeedCategory(c.get(0).asString(), Nature.fromDb(c.get(1).asString()), settlement));
            }
            boolean isProtected = g.has("protected") && g.get("protected").asBoolean();
            result.add(new SeedGroup(g.get("name").asString(), GroupType.fromDb(g.get("type").asString()), isProtected, List.copyOf(cats)));
        }
        return List.copyOf(result);
    }

    private static List<SeedRule> readRules(JsonNode root) {
        List<SeedRule> result = new ArrayList<>();
        for (JsonNode r : root.get("rules")) {
            MatchType type = r.size() > 3 ? MatchType.fromDb(r.get(3).asString()) : MatchType.CONTAINS;
            result.add(new SeedRule(r.get(0).asString(), r.get(1).asString(), r.get(2).asString(), type));
        }
        return List.copyOf(result);
    }

    private static BanksaladMapping readMapping(JsonNode root) {
        Map<String, String> income = new LinkedHashMap<>();
        String incomeDefault = "기타 수입";
        for (Map.Entry<String, JsonNode> e : root.get("income").properties()) {
            if (e.getKey().equals("_default")) incomeDefault = e.getValue().asString();
            else income.put(e.getKey(), e.getValue().asString());
        }
        Map<String, String> excluded = new LinkedHashMap<>();
        root.get("transferExcluded").properties().forEach(e -> excluded.put(e.getKey(), e.getValue().asString()));
        JsonNode fb = root.get("fallback");
        return new BanksaladMapping(
                targets(root.get("expense")), Map.copyOf(income), incomeDefault,
                targets(root.get("transferOutgoing")), Map.copyOf(excluded),
                new Target(fb.get(0).asString(), fb.get(1).asString()));
    }

    private static Map<String, Target> targets(JsonNode node) {
        Map<String, Target> map = new LinkedHashMap<>();
        node.properties().forEach(e -> map.put(e.getKey(), new Target(e.getValue().get(0).asString(), e.getValue().get(1).asString())));
        return Map.copyOf(map);
    }
}
