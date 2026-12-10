package io.github.jonghwanwon.budgetminister.application.importing;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/** 가져오기 요청·응답 형태 (06_API_명세.md 2.8~2.10) */
public final class ImportModels {

    private ImportModels() {}

    /** 사용자가 바꾼 행. {categoryId, nature} 또는 {asTransfer: true} */
    public record RowOverride(UUID categoryId, String nature, Boolean asTransfer) {}

    public record Decision(int index, boolean selected, RowOverride override) {}

    public record Counts(@JsonProperty("new") int newCount, int changed, int suspect, int excluded, int duplicate, int needsReview) {}

    public record RawSummary(String type, String cat, long raw) {}

    public record Result(
            String kind, UUID categoryId, String groupName, String categoryName, String nature, long amount,
            String reason, String excludeReason, UUID pairTransactionId) {}

    public record Existing(UUID id, String description, String bkCategory) {}

    public record PreviewRow(
            int index, String status, boolean selected, boolean selectable, RawSummary raw, LocalDate date,
            LocalTime time, String description, String paymentMethod, Result result, Existing existing) {}

    public record Preview(String basis, Counts counts, List<PreviewRow> rows) {}

    public record ApplyResult(UUID batchId, int added, int hidden, int updated, int skipped) {}

    public record Batch(
            UUID id, String fileName, OffsetDateTime importedAt, int added, int hidden, int updated, int skipped,
            String status) {}

    public record UndoResult(int deleted, int restored) {}
}
