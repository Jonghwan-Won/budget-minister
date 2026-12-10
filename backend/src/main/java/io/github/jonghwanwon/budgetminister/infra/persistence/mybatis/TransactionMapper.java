package io.github.jonghwanwon.budgetminister.infra.persistence.mybatis;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/** 내역 목록·월 합계 (resources/mapper/TransactionMapper.xml). 여러 테이블을 엮은 화면 데이터·집계라 MyBatis */
@Mapper
public interface TransactionMapper {

    record TxListRow(
            UUID id, LocalDate txDate, LocalTime txTime, String kind, String nature, UUID categoryId,
            String categoryName, UUID groupId, String groupName, String excludeReason, String description,
            long amount, long discount, String paymentMethod, String memo, String source) {}

    record MonthSummaryRow(long income, long saving, long fixed, long variable) {}

    /** 숨김을 뺀 그 기간 내역, 최근 순 */
    List<TxListRow> selectList(@Param("ledgerId") UUID ledgerId, @Param("from") LocalDate from, @Param("to") LocalDate to);

    MonthSummaryRow selectSummary(@Param("ledgerId") UUID ledgerId, @Param("from") LocalDate from, @Param("to") LocalDate to);

    /** 내역이 있는 달(YYYY-MM), 최근 순 */
    List<String> selectMonths(@Param("ledgerId") UUID ledgerId);
}
