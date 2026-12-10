package io.github.jonghwanwon.budgetminister.domain.importing;

import io.github.jonghwanwon.budgetminister.domain.importing.BanksaladMapping.Target;
import io.github.jonghwanwon.budgetminister.domain.ledger.CategoryRef;
import io.github.jonghwanwon.budgetminister.domain.ledger.Nature;
import io.github.jonghwanwon.budgetminister.domain.ledger.Taxonomy;
import io.github.jonghwanwon.budgetminister.domain.ledger.TxKind;
import java.util.List;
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

    private MappedRow mapTransfer(RawRow row, long abs, Optional<Matched> rule) {
        String excluded = mapping.transferExcluded().get(row.cat());
        if (excluded != null) return MappedRow.exclude(abs, excluded);
        boolean outgoing = row.raw() < 0;
        if (outgoing && rule.isPresent()) return classified(TxKind.EXPENSE, rule.get().category(), rule.get().nature(), abs, rule.get().reason());
        Target saving = outgoing ? mapping.transferOutgoing().get(row.cat()) : null;
        if (saving != null) {
            CategoryRef c = resolve(saving);
            return classified(TxKind.EXPENSE, c, c.nature(), abs, "뱅샐 “" + row.cat() + "”");
        }
        return MappedRow.exclude(abs, outgoing ? "나간 이체" : "들어온 이체");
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
