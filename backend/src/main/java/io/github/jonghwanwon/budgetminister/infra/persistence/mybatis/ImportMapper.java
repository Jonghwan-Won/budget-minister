package io.github.jonghwanwon.budgetminister.infra.persistence.mybatis;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/**
 * 엑셀 가져오기 미리보기·반영·되돌리기 (resources/mapper/ImportMapper.xml).
 * 대량 insert·여러 테이블 비교라 MyBatis. 모든 쿼리는 ledger_id 범위로 제한한다.
 */
@Mapper
public interface ImportMapper {

    record CategoryRow(UUID id, UUID groupId, String groupName, String groupType, String name, String nature) {}

    record RuleRow(String keyword, String matchType, UUID categoryId, String nature) {}

    record ExistingRow(
            UUID id, LocalDate txDate, LocalTime txTime, String bkType, String bkCategory, long bkRawAmount,
            String paymentMethod, String description) {}

    /** 판정에 쓰인 기존 데이터 지문의 재료 (05장 1절 basis) */
    record BasisRow(long importedCount, String importedMaxUpdated, long ruleCount, String ruleMaxCreated, long categoryCount) {}

    /** 내역 한 건의 분류·뱅샐 원본 값. update 전 상태(before)와 되돌리기 복원에 쓴다 */
    record TxSnapshot(
            UUID id, String kind, String nature, UUID categoryId, long amount, String excludeReason,
            String description, String bkType, String bkCategory, Long bkRawAmount) {}

    record TxInsert(
            UUID id, LocalDate txDate, LocalTime txTime, String kind, String nature, UUID categoryId,
            String excludeReason, String description, long amount, String paymentMethod, String memo,
            String bkType, String bkCategory, long bkRawAmount) {}

    record ChangeInsert(UUID transactionId, String changeType, String before) {}

    record ChangeRow(UUID transactionId, String changeType, String before) {}

    record BatchRow(
            UUID id, String fileName, OffsetDateTime importedAt, int addedCount, int hiddenCount, int updatedCount,
            int skippedCount, String status) {}

    List<CategoryRow> selectTaxonomy(@Param("ledgerId") UUID ledgerId);

    List<RuleRow> selectRules(@Param("ledgerId") UUID ledgerId);

    List<ExistingRow> selectImported(@Param("ledgerId") UUID ledgerId);

    BasisRow selectBasis(@Param("ledgerId") UUID ledgerId);

    List<TxSnapshot> selectSnapshots(@Param("ledgerId") UUID ledgerId, @Param("ids") Collection<UUID> ids);

    void insertBatch(@Param("id") UUID id, @Param("ledgerId") UUID ledgerId, @Param("fileName") String fileName, @Param("userId") UUID userId);

    void insertTransactions(
            @Param("ledgerId") UUID ledgerId, @Param("batchId") UUID batchId, @Param("userId") UUID userId,
            @Param("rows") List<TxInsert> rows);

    void insertChanges(@Param("batchId") UUID batchId, @Param("changes") List<ChangeInsert> changes);

    int updateSnapshot(@Param("ledgerId") UUID ledgerId, @Param("userId") UUID userId, @Param("s") TxSnapshot snapshot);

    void updateBatchCounts(
            @Param("batchId") UUID batchId, @Param("added") int added, @Param("hidden") int hidden,
            @Param("updated") int updated, @Param("skipped") int skipped);

    List<BatchRow> selectBatches(@Param("ledgerId") UUID ledgerId);

    Optional<BatchRow> selectBatch(@Param("ledgerId") UUID ledgerId, @Param("batchId") UUID batchId);

    List<ChangeRow> selectChanges(@Param("batchId") UUID batchId);

    /** 이 묶음보다 나중에 반영된(되돌리지 않은) 묶음이 이 묶음의 내역을 수정한 건수 */
    int countLaterUpdates(@Param("ledgerId") UUID ledgerId, @Param("batchId") UUID batchId);

    /** 이 묶음이 넣거나 고친 내역 중 반영 뒤 사용자가 고친 건수(updated_at이 반영 시각보다 늦음) */
    int countEditedAfter(@Param("ledgerId") UUID ledgerId, @Param("batchId") UUID batchId);

    int deleteTransactions(@Param("ledgerId") UUID ledgerId, @Param("ids") Collection<UUID> ids);

    void markUndone(@Param("batchId") UUID batchId, @Param("userId") UUID userId);
}
