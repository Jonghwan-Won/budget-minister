package io.github.jonghwanwon.budgetminister.domain.importing;

import io.github.jonghwanwon.budgetminister.domain.importing.BanksaladMapping.Target;
import io.github.jonghwanwon.budgetminister.domain.ledger.CategoryRef;
import io.github.jonghwanwon.budgetminister.domain.ledger.GroupType;
import io.github.jonghwanwon.budgetminister.domain.ledger.Nature;
import io.github.jonghwanwon.budgetminister.domain.ledger.Taxonomy;
import io.github.jonghwanwon.budgetminister.domain.ledger.TxKind;
import java.time.Duration;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * 뱅샐 한 행을 우리 분류로 바꾼다 — mapRow (05_엑셀가져오기_설계.md 3절 흐름도).
 * 구성원 간 이체 판정(그룹)은 아직 하지 않는다: 그룹 기능(M2 2.1-1) 때 추가.
 *
 * @param rules 적용 순서대로(사용자 규칙 최근 순 → 기본 규칙 정의 순). 첫 번째로 맞는 규칙 하나만
 */
public record RowMapper(Taxonomy taxonomy, List<Rule> rules, BanksaladMapping mapping) {

    static final String TYPE_TRANSFER = "이체";
    static final String TYPE_INCOME = "수입";
    public static final String OWN_TRANSFER = "내 계좌 간 이체";

    public MappedRow map(RawRow row) {
        long abs = Math.abs(row.raw());
        if (row.raw() == 0) return MappedRow.exclude(0, "0원");

        Optional<Matched> rule = findRule(row.desc());
        return switch (row.type()) {
            case TYPE_TRANSFER -> mapTransfer(row, abs, rule);
            case TYPE_INCOME -> mapIncome(row, abs);
            default -> mapExpense(row, abs, rule);
        };
    }

    /**
     * 파일 전체를 mapRow 한 뒤 내 계좌 간 이체 짝을 찾는다.
     * 이체 출금·입금이 같은 날·같은 금액·반대 부호로 한 쌍 있으면 내 계좌끼리 옮긴 돈으로 보고 집계에서 뺀다.
     * 단 출금 쪽이 규칙·뱅샐 저축/투자/대출로 분류됐으면(적금 넣기 등) 출금은 그 분류대로 두고 입금 쪽만 뺀다.
     * 후보가 여럿이면 시각 차이가 가장 작은 입금과 짝짓는다.
     */
    public List<MappedRow> mapAll(List<RawRow> rows) {
        List<MappedRow> mapped = new ArrayList<>(rows.stream().map(this::map).toList());
        Map<PairKey, List<Integer>> incoming = new HashMap<>();
        for (int i = 0; i < rows.size(); i++) {
            if (pairable(rows.get(i), mapped.get(i)) && rows.get(i).raw() > 0) {
                incoming.computeIfAbsent(PairKey.of(rows.get(i)), k -> new ArrayList<>()).add(i);
            }
        }
        for (int i = 0; i < rows.size(); i++) {
            RawRow out = rows.get(i);
            if (!pairable(out, mapped.get(i)) || out.raw() > 0) continue;
            List<Integer> candidates = incoming.getOrDefault(PairKey.of(out), List.of());
            Integer in = candidates.stream()
                    .min(Comparator.comparingLong(j -> Math.abs(Duration.between(out.t(), rows.get(j).t()).toSeconds())))
                    .orElse(null);
            if (in == null) continue;
            candidates.remove(in);
            if (mapped.get(i).needsReview()) mapped.set(i, MappedRow.exclude(Math.abs(out.raw()), OWN_TRANSFER));
            mapped.set(in, MappedRow.exclude(Math.abs(rows.get(in).raw()), OWN_TRANSFER));
        }
        return mapped;
    }

    /** 짝 후보: 이체이면서 카드대금·0원처럼 이미 빠진 행이 아닌 것 */
    private static boolean pairable(RawRow row, MappedRow m) {
        return TYPE_TRANSFER.equals(row.type()) && !m.excluded();
    }

    private record PairKey(LocalDate d, long abs) {
        static PairKey of(RawRow r) {
            return new PairKey(r.d(), Math.abs(r.raw()));
        }
    }

    /**
     * 이체 한 행. 카드대금은 이중 집계라 뺀다. 그 밖에는 돈이 실제로 나가고 들어온 것으로 본다:
     * 출금은 규칙 → 뱅샐 저축/투자/대출 → 기타 지출(분류 필요), 입금은 수입 규칙 → 기타 수입(분류 필요).
     * 내 계좌 간 이체는 mapAll이 짝을 찾아 뺀다.
     */
    private MappedRow mapTransfer(RawRow row, long abs, Optional<Matched> rule) {
        String excluded = mapping.transferExcluded().get(row.cat());
        if (excluded != null) return MappedRow.exclude(abs, excluded);
        if (row.raw() > 0) {
            if (rule.isPresent() && rule.get().category().groupType() == GroupType.INCOME) {
                return classified(TxKind.INCOME, rule.get().category(), Nature.INCOME, abs, rule.get().reason());
            }
            CategoryRef c = taxonomy.resolve(
                    BanksaladMapping.INCOME_GROUP, mapping.incomeDefault(), BanksaladMapping.INCOME_GROUP, mapping.incomeDefault());
            return classified(TxKind.INCOME, c, Nature.INCOME, abs, MappedRow.REASON_NEEDS_REVIEW);
        }
        if (rule.isPresent()) return classified(TxKind.EXPENSE, rule.get().category(), rule.get().nature(), abs, rule.get().reason());
        Target saving = mapping.transferOutgoing().get(row.cat());
        if (saving != null) {
            CategoryRef c = resolve(saving);
            return classified(TxKind.EXPENSE, c, c.nature(), abs, "뱅샐 “" + row.cat() + "”");
        }
        CategoryRef c = resolve(mapping.fallback());
        return classified(TxKind.EXPENSE, c, c.nature(), abs, MappedRow.REASON_NEEDS_REVIEW);
    }

    private MappedRow mapIncome(RawRow row, long abs) {
        String name = mapping.income().get(row.cat());
        String reason = name != null ? "뱅샐 분류" : "기본값";
        CategoryRef c = taxonomy.resolve(
                BanksaladMapping.INCOME_GROUP, name != null ? name : mapping.incomeDefault(),
                BanksaladMapping.INCOME_GROUP, mapping.incomeDefault());
        return classified(TxKind.INCOME, c, Nature.INCOME, abs, reason);
    }

    private MappedRow mapExpense(RawRow row, long abs, Optional<Matched> rule) {
        CategoryRef c;
        Nature nature;
        String reason;
        Target bk = mapping.expense().get(row.cat());
        Optional<CategoryRef> mapped = bk == null ? Optional.empty() : taxonomy.find(bk.group(), bk.name());
        if (rule.isPresent()) {
            c = rule.get().category();
            nature = rule.get().nature();
            reason = rule.get().reason();
        } else if (mapped.isPresent()) {
            c = mapped.get();
            nature = c.nature();
            reason = "뱅샐 분류";
        } else {
            c = resolve(mapping.fallback());
            nature = c.nature();
            reason = MappedRow.REASON_NEEDS_REVIEW;
        }
        if (row.raw() > 0) return classified(TxKind.EXPENSE, c, nature, -abs, "환불·취소");
        return classified(TxKind.EXPENSE, c, nature, abs, reason);
    }

    private CategoryRef resolve(Target t) {
        Target fb = mapping.fallback();
        return taxonomy.resolve(t.group(), t.name(), fb.group(), fb.name());
    }

    private static MappedRow classified(TxKind kind, CategoryRef c, Nature nature, long amount, String reason) {
        return new MappedRow(kind, c, nature, amount, reason, null);
    }

    /** 규칙이 가리키는 소분류가 지금 없으면 그 규칙은 건너뛴다 */
    private Optional<Matched> findRule(String desc) {
        for (Rule r : rules) {
            if (!r.matches(desc)) continue;
            Optional<CategoryRef> c = taxonomy.byId(r.categoryId());
            if (c.isEmpty()) continue;
            Nature nature = r.nature() != null ? r.nature() : c.get().nature();
            return Optional.of(new Matched(c.get(), nature, "규칙 “" + r.keyword().strip() + "”"));
        }
        return Optional.empty();
    }

    private record Matched(CategoryRef category, Nature nature, String reason) {}
}
