package io.github.jonghwanwon.budgetminister.infra.persistence.mybatis;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/**
 * 월간·연간 집계 재료 (resources/mapper/ReportMapper.xml). 집계라 MyBatis.
 * 모든 쿼리는 ledger_id 범위로 제한한다.
 */
@Mapper
public interface ReportMapper {

    /** 날짜·종류·구분·분류·결제수단별 합계 한 줄(숨김 제외, 이체 포함) */
    record SumRow(
            LocalDate txDate, String kind, String nature, String groupName, String groupType, Integer groupSort,
            String categoryName, boolean settlement, String paymentMethod, long amount) {}

    List<SumRow> selectSums(@Param("ledgerId") UUID ledgerId, @Param("from") LocalDate from, @Param("to") LocalDate to);

    long selectGoal(@Param("ledgerId") UUID ledgerId);

    /** 숨김을 뺀 마지막 내역 날짜(없으면 null) */
    LocalDate selectLastDate(@Param("ledgerId") UUID ledgerId);
}
