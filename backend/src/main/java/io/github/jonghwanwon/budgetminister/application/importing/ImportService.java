package io.github.jonghwanwon.budgetminister.application.importing;

import io.github.jonghwanwon.budgetminister.application.ApiException;
import io.github.jonghwanwon.budgetminister.application.CurrentUser;
import io.github.jonghwanwon.budgetminister.application.importing.ImportModels.ApplyResult;
import io.github.jonghwanwon.budgetminister.application.importing.ImportModels.Batch;
import io.github.jonghwanwon.budgetminister.application.importing.ImportModels.Counts;
import io.github.jonghwanwon.budgetminister.application.importing.ImportModels.Decision;
import io.github.jonghwanwon.budgetminister.application.importing.ImportModels.Existing;
import io.github.jonghwanwon.budgetminister.application.importing.ImportModels.Preview;
import io.github.jonghwanwon.budgetminister.application.importing.ImportModels.PreviewRow;
import io.github.jonghwanwon.budgetminister.application.importing.ImportModels.RawSummary;
import io.github.jonghwanwon.budgetminister.application.importing.ImportModels.Result;
import io.github.jonghwanwon.budgetminister.application.importing.ImportModels.RowOverride;
import io.github.jonghwanwon.budgetminister.application.importing.ImportModels.UndoResult;
import io.github.jonghwanwon.budgetminister.application.ledger.SeedData;
import io.github.jonghwanwon.budgetminister.domain.importing.ExistingImport;
import io.github.jonghwanwon.budgetminister.domain.importing.ImportClassifier;
import io.github.jonghwanwon.budgetminister.domain.importing.ImportClassifier.Judgement;
import io.github.jonghwanwon.budgetminister.domain.importing.ImportStatus;
import io.github.jonghwanwon.budgetminister.domain.importing.MappedRow;
import io.github.jonghwanwon.budgetminister.domain.importing.MatchType;
import io.github.jonghwanwon.budgetminister.domain.importing.RawRow;
import io.github.jonghwanwon.budgetminister.domain.importing.RowMapper;
import io.github.jonghwanwon.budgetminister.domain.importing.Rule;
import io.github.jonghwanwon.budgetminister.domain.ledger.CategoryRef;
import io.github.jonghwanwon.budgetminister.domain.ledger.GroupType;
import io.github.jonghwanwon.budgetminister.domain.ledger.Nature;
import io.github.jonghwanwon.budgetminister.domain.ledger.Taxonomy;
import io.github.jonghwanwon.budgetminister.domain.ledger.TxKind;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.ImportMapper;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.ImportMapper.BasisRow;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.ImportMapper.ChangeInsert;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.ImportMapper.ChangeRow;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.ImportMapper.TxInsert;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.ImportMapper.TxSnapshot;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

/**
 * 엑셀 가져오기: 무상태 미리보기 → 반영(트랜잭션 하나) → 되돌리기 (05_엑셀가져오기_설계.md).
 * 판정은 domain(RowMapper·ImportClassifier), 여기서는 조회·저장과 조립만 한다.
 * 로그에는 건수·id만 남긴다(내역 내용·금액 금지).
 */
@Service
public class ImportService {

    private static final Logger log = LoggerFactory.getLogger(ImportService.class);
    private static final int CHUNK = 1_000;
    private static final String MANUALLY_EXCLUDED = "직접 제외";
    private static final String MANUALLY_HIDDEN = "직접 뺌";

    private final ImportMapper imports;
    private final CurrentUser me;
    private final SeedData seed;
    private final JsonMapper json = JsonMapper.builder().build();

    public ImportService(ImportMapper imports, CurrentUser me, SeedData seed) {
        this.imports = imports;
        this.me = me;
        this.seed = seed;
    }

    /** 판정에 필요한 모든 것: 분류 체계, 행별 mapRow 결과와 상태, basis */
    private record Judged(Taxonomy taxonomy, List<RawRow> rows, List<MappedRow> mapped, List<Judgement> judgements, String basis) {}

    @Transactional(readOnly = true)
    public Preview preview(List<RawRow> rows) {
        return toPreview(judge(me.ledgerId(), rows));
    }

    @Transactional
    public ApplyResult apply(String fileName, String basis, List<RawRow> rows, List<Decision> decisions) {
        UUID ledgerId = me.ledgerId();
        UUID userId = me.userId();
        Judged j = judge(ledgerId, rows);
        if (!j.basis().equals(basis)) {
            throw new ApiException(HttpStatus.CONFLICT, "PREVIEW_STALE", "미리보기 뒤에 데이터가 바뀌었어요. 다시 확인해 주세요.", toPreview(j));
        }
        Map<Integer, Decision> byIndex = decisions == null ? Map.of()
                : decisions.stream().collect(Collectors.toMap(Decision::index, Function.identity(), (a, b) -> b));

        UUID batchId = UUID.randomUUID();
        imports.insertBatch(batchId, ledgerId, fileName == null || fileName.isBlank() ? "가져오기" : fileName.strip(), userId);

        List<TxInsert> inserts = new ArrayList<>();
        List<ChangeInsert> changes = new ArrayList<>();
        Map<UUID, TxSnapshot> before = snapshotsOf(ledgerId, j);
        int hidden = 0;
        int updated = 0;
        int skipped = 0;

        for (int i = 0; i < j.rows().size(); i++) {
            RawRow r = j.rows().get(i);
            Judgement judgement = j.judgements().get(i);
            Decision d = byIndex.get(i);
            ImportStatus status = judgement.status();
            boolean selected = status.selectable() && (d == null ? status.selectedByDefault() : d.selected());
            MappedRow m = d == null || d.override() == null ? j.mapped().get(i) : override(j.taxonomy(), r, d.override());

            switch (status) {
                case DUPLICATE -> skipped++;
                case NEW, EXCLUDED -> {
                    UUID id = UUID.randomUUID();
                    if (selected) {
                        inserts.add(insertOf(id, r, m.kind(), m));
                    } else {
                        String why = j.mapped().get(i).excluded() ? j.mapped().get(i).excludeReason() : MANUALLY_HIDDEN;
                        inserts.add(insertOf(id, r, TxKind.HIDDEN, hiddenRow(m.amount(), why)));
                        hidden++;
                    }
                    changes.add(new ChangeInsert(id, "insert", null));
                }
                case CHANGED, SUSPECT -> {
                    if (!selected) continue;
                    TxSnapshot old = before.get(judgement.existing().id());
                    TxSnapshot next = status == ImportStatus.CHANGED ? changedSnapshot(old, r, m) : suspectSnapshot(old, r);
                    imports.updateSnapshot(ledgerId, userId, next);
                    changes.add(new ChangeInsert(old.id(), "update", toJson(old)));
                    updated++;
                }
            }
        }
        for (int from = 0; from < inserts.size(); from += CHUNK) {
            imports.insertTransactions(ledgerId, batchId, userId, inserts.subList(from, Math.min(from + CHUNK, inserts.size())));
        }
        for (int from = 0; from < changes.size(); from += CHUNK) {
            imports.insertChanges(batchId, changes.subList(from, Math.min(from + CHUNK, changes.size())));
        }
        int added = inserts.size() - hidden;
        imports.updateBatchCounts(batchId, added, hidden, updated, skipped);
        log.info("가져오기 반영 batch={} 추가 {} 숨김 {} 수정 {} 중복 {}", batchId, added, hidden, updated, skipped);
        return new ApplyResult(batchId, added, hidden, updated, skipped);
    }

    @Transactional(readOnly = true)
    public List<Batch> batches() {
        return imports.selectBatches(me.ledgerId()).stream()
                .map(b -> new Batch(b.id(), b.fileName(), b.importedAt(), b.addedCount(), b.hiddenCount(), b.updatedCount(), b.skippedCount(), b.status()))
                .toList();
    }

    @Transactional
    public UndoResult undo(UUID batchId, boolean force) {
        UUID ledgerId = me.ledgerId();
        ImportMapper.BatchRow batch = imports.selectBatch(ledgerId, batchId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "가져오기 기록을 찾지 못했어요."));
        if ("undone".equals(batch.status())) {
            throw new ApiException(HttpStatus.CONFLICT, "ALREADY_UNDONE", "이미 되돌린 가져오기예요.");
        }
        if (imports.countLaterUpdates(ledgerId, batchId) > 0) {
            throw new ApiException(HttpStatus.CONFLICT, "LATER_BATCH_DEPENDS", "나중에 가져온 파일이 이 내역을 고쳤어요. 나중 것부터 되돌려 주세요.");
        }
        int edited = imports.countEditedAfter(ledgerId, batchId);
        if (edited > 0 && !force) {
            throw new ApiException(HttpStatus.CONFLICT, "EDITED_AFTER_IMPORT",
                    "가져온 뒤에 고친 내역이 " + edited + "건 있어요. 되돌리면 그 수정도 사라져요.", Map.of("count", edited));
        }
        List<UUID> deleteIds = new ArrayList<>();
        int restored = 0;
        for (ChangeRow c : imports.selectChanges(batchId)) {
            if ("insert".equals(c.changeType())) {
                deleteIds.add(c.transactionId());
            } else {
                imports.updateSnapshot(ledgerId, me.userId(), fromJson(c.before()));
                restored++;
            }
        }
        int deleted = 0;
        for (int from = 0; from < deleteIds.size(); from += CHUNK) {
            deleted += imports.deleteTransactions(ledgerId, deleteIds.subList(from, Math.min(from + CHUNK, deleteIds.size())));
        }
        imports.markUndone(batchId, me.userId());
        log.info("가져오기 되돌리기 batch={} 삭제 {} 복원 {}", batchId, deleted, restored);
        return new UndoResult(deleted, restored);
    }

    // ---------------------------------------------------------------- 판정

    private Judged judge(UUID ledgerId, List<RawRow> rows) {
        Taxonomy taxonomy = new Taxonomy(imports.selectTaxonomy(ledgerId).stream()
                .map(c -> new CategoryRef(c.id(), c.groupId(), c.groupName(), GroupType.fromDb(c.groupType()), c.name(), Nature.fromDb(c.nature())))
                .toList());
        List<Rule> rules = imports.selectRules(ledgerId).stream()
                .map(r -> new Rule(r.keyword(), MatchType.fromDb(r.matchType()), r.categoryId(), Nature.fromDb(r.nature())))
                .toList();
        RowMapper mapper = new RowMapper(taxonomy, rules, seed.mapping());
        List<MappedRow> mapped = mapper.mapAll(rows);
        List<ExistingImport> existing = imports.selectImported(ledgerId).stream()
                .map(e -> new ExistingImport(e.id(), e.txDate(), e.txTime(), e.bkType(), e.bkCategory(), e.bkRawAmount(), e.paymentMethod(), e.description()))
                .toList();
        List<Judgement> judgements = ImportClassifier.classify(rows, mapped, existing);
        return new Judged(taxonomy, rows, mapped, judgements, basis(imports.selectBasis(ledgerId)));
    }

    private static Preview toPreview(Judged j) {
        int[] n = new int[ImportStatus.values().length];
        int needsReview = 0;
        List<PreviewRow> rows = new ArrayList<>();
        for (int i = 0; i < j.rows().size(); i++) {
            RawRow r = j.rows().get(i);
            MappedRow m = j.mapped().get(i);
            Judgement jd = j.judgements().get(i);
            n[jd.status().ordinal()]++;
            if (jd.status() == ImportStatus.NEW && m.needsReview()) needsReview++;
            CategoryRef c = m.category();
            Result result = new Result(
                    m.kind().db(), c == null ? null : c.id(), c == null ? null : c.groupName(), c == null ? null : c.name(),
                    m.nature() == null ? null : m.nature().db(), m.amount(), m.reason(), m.excludeReason(), null);
            Existing existing = jd.existing() == null ? null
                    : new Existing(jd.existing().id(), jd.existing().description(), jd.existing().bkCategory());
            rows.add(new PreviewRow(
                    i, jd.status().json(), jd.status().selectedByDefault(), jd.status().selectable(),
                    new RawSummary(r.type(), r.cat(), r.raw()), r.d(), r.t(), r.desc(), r.pay(), result, existing));
        }
        Counts counts = new Counts(
                n[ImportStatus.NEW.ordinal()], n[ImportStatus.CHANGED.ordinal()], n[ImportStatus.SUSPECT.ordinal()],
                n[ImportStatus.EXCLUDED.ordinal()], n[ImportStatus.DUPLICATE.ordinal()], needsReview);
        return new Preview(j.basis(), counts, rows);
    }

    private static String basis(BasisRow b) {
        String material = b.importedCount() + "|" + b.importedMaxUpdated() + "|" + b.ruleCount() + "|" + b.ruleMaxCreated() + "|" + b.categoryCount();
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(material.getBytes(StandardCharsets.UTF_8));
            return "sha256:" + HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    // ---------------------------------------------------------------- 반영 도우미

    /** 사용자가 고른 분류로 다시 만든다. 서버가 다시 검증한다(소분류 존재·구분 일치) — 아니면 400 */
    private static MappedRow override(Taxonomy taxonomy, RawRow r, RowOverride o) {
        long abs = Math.abs(r.raw());
        if (Boolean.TRUE.equals(o.asTransfer())) {
            return new MappedRow(TxKind.TRANSFER, null, null, abs, "직접 수정", MANUALLY_EXCLUDED);
        }
        CategoryRef c = o.categoryId() == null ? null : taxonomy.byId(o.categoryId()).orElse(null);
        if (c == null) throw invalid("없는 분류예요.");
        if (c.groupType() == GroupType.INCOME) {
            if (o.nature() != null && Nature.fromDb(o.nature()) != Nature.INCOME) throw invalid("수입 분류의 구분은 수입이에요.");
            return new MappedRow(TxKind.INCOME, c, Nature.INCOME, abs, "직접 수정", null);
        }
        Nature nature = o.nature() == null ? c.nature() : parseNature(o.nature());
        if (nature == Nature.INCOME) throw invalid("지출 분류에 수입 구분을 쓸 수 없어요.");
        long amount = r.raw() > 0 ? -abs : abs; // 지출 쪽에서 + 금액은 환불
        return new MappedRow(TxKind.EXPENSE, c, nature, amount, "직접 수정", null);
    }

    private static Nature parseNature(String value) {
        try {
            return Nature.fromDb(value);
        } catch (IllegalArgumentException e) {
            throw invalid("구분 값이 올바르지 않아요.");
        }
    }

    private static ApiException invalid(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", message);
    }

    private static TxInsert insertOf(UUID id, RawRow r, TxKind kind, MappedRow m) {
        boolean classified = kind.classified();
        return new TxInsert(
                id, r.d(), r.t(), kind.db(),
                classified ? m.nature().db() : null,
                classified ? m.category().id() : null,
                classified ? null : m.excludeReason(),
                r.desc(), m.amount(), r.pay(), r.memo().isEmpty() ? null : r.memo(),
                r.type(), r.cat(), r.raw());
    }

    /** 변경: 뱅샐 원본과 분류 결과를 새 값으로 */
    private static TxSnapshot changedSnapshot(TxSnapshot old, RawRow r, MappedRow m) {
        boolean classified = m.kind().classified();
        return new TxSnapshot(
                old.id(), m.kind().db(), classified ? m.nature().db() : null, classified ? m.category().id() : null,
                m.amount(), classified ? null : m.excludeReason(), old.description(), r.type(), r.cat(), r.raw());
    }

    /** 의심: 내용과 뱅샐 원본만 새 값으로, 분류는 그대로 */
    private static TxSnapshot suspectSnapshot(TxSnapshot old, RawRow r) {
        return new TxSnapshot(
                old.id(), old.kind(), old.nature(), old.categoryId(), old.amount(), old.excludeReason(),
                r.desc(), r.type(), r.cat(), r.raw());
    }

    private Map<UUID, TxSnapshot> snapshotsOf(UUID ledgerId, Judged j) {
        List<UUID> ids = j.judgements().stream()
                .filter(x -> x.status() == ImportStatus.CHANGED || x.status() == ImportStatus.SUSPECT)
                .map(x -> x.existing().id())
                .toList();
        if (ids.isEmpty()) return Map.of();
        return imports.selectSnapshots(ledgerId, ids).stream().collect(Collectors.toMap(TxSnapshot::id, Function.identity()));
    }

    private String toJson(TxSnapshot s) {
        return json.writeValueAsString(s);
    }

    private TxSnapshot fromJson(String s) {
        return json.readValue(s, TxSnapshot.class);
    }

    /** 숨김 행: 분류 없이 사유만 */
    private static MappedRow hiddenRow(long amount, String why) {
        return new MappedRow(TxKind.HIDDEN, null, null, amount, why, why);
    }
}
