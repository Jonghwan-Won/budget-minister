package io.github.jonghwanwon.budgetminister.infra.persistence.mybatis;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/**
 * 내역 목록·월 합계·직접 입력·수정·삭제 (resources/mapper/TransactionMapper.xml).
 * 목록·집계는 여러 테이블을 엮은 화면 데이터라 MyBatis. 쓰기도 같은 유스케이스(내역 화면)이고
 * PostgreSQL enum(tx_kind·nature) 캐스팅이 필요해 같은 매퍼에 둔다. 모든 쿼리는 ledger_id 범위로 제한한다.
 */
@Mapper
public interface TransactionMapper {

    /** 소분류 정보: 대분류 종류(income/saving/consumption)와 기본 구분 */
    record CategoryInfo(String groupType, String nature) {}

    /** 쓰기 전에 확인할 내 내역 한 건 */
    record OwnTx(UUID id, String kind, String source, boolean imported) {}

    /** 직접 입력·수정에 쓰는 값 */
    record TxWrite(
            UUID id, LocalDate txDate, LocalTime txTime, String kind, String nature, UUID categoryId,
            String excludeReason, String description, long amount, String paymentMethod, String memo) {}

    Optional<CategoryInfo> selectCategory(@Param("ledgerId") UUID ledgerId, @Param("categoryId") UUID categoryId);

    Optional<OwnTx> selectOwn(@Param("ledgerId") UUID ledgerId, @Param("id") UUID id);

    void insertManual(@Param("ledgerId") UUID ledgerId, @Param("userId") UUID userId, @Param("t") TxWrite tx);

    int updateTx(@Param("ledgerId") UUID ledgerId, @Param("userId") UUID userId, @Param("t") TxWrite tx);

    /**
     * 같은 내용(description 완전 일치)의 다른 내역도 t와 같은 분류·구분으로 바꾼다. 숨김과 계좌 간 이체 짝은 건드리지 않는다.
     *
     * @param from null이면 기간 제한 없음, 있으면 그 날짜 이후(포함)만
     */
    int updateSameDescription(
            @Param("ledgerId") UUID ledgerId, @Param("userId") UUID userId, @Param("t") TxWrite tx, @Param("from") LocalDate from);

    int deleteTx(@Param("ledgerId") UUID ledgerId, @Param("id") UUID id);

    /** 가져온 내역 삭제 = 숨김(다음 가져오기에서 중복으로 걸러지게 뱅샐 원본은 남긴다) */
    int hideTx(@Param("ledgerId") UUID ledgerId, @Param("userId") UUID userId, @Param("id") UUID id, @Param("reason") String reason);

    record TxListRow(
            UUID id, LocalDate txDate, LocalTime txTime, String kind, String nature, UUID categoryId,
            String categoryName, UUID groupId, String groupName, String excludeReason, String description,
            long amount, long discount, String paymentMethod, String memo, String source) {}

    record MonthSummaryRow(long income, long saving, long fixed, long variable) {}

    /** 숨김을 뺀 그 기간 내역, 최근 순 */
    List<TxListRow> selectList(@Param("ledgerId") UUID ledgerId, @Param("from") LocalDate from, @Param("to") LocalDate to);

    MonthSummaryRow selectSummary(@Param("ledgerId") UUID ledgerId, @Param("from") LocalDate from, @Param("to") LocalDate to);

    /** 이 가계부에서 쓴 결제수단, 많이 쓴 순(같으면 최근에 쓴 순). 입력 칸 자동완성용 */
    List<String> selectPaymentMethods(@Param("ledgerId") UUID ledgerId, @Param("limit") int limit);

    /** 내역이 있는 달(YYYY-MM), 최근 순 */
    List<String> selectMonths(@Param("ledgerId") UUID ledgerId);
}
