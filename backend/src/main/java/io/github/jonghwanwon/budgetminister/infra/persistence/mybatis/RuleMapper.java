package io.github.jonghwanwon.budgetminister.infra.persistence.mybatis;

import java.util.List;
import java.util.UUID;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/**
 * 분류 규칙 (resources/mapper/RuleMapper.xml). 가져오기 유스케이스와 같은 방식(MyBatis)으로 두고,
 * PostgreSQL enum(match_type·nature) 캐스팅을 SQL에서 직접 한다.
 */
@Mapper
public interface RuleMapper {

    record RuleView(
            UUID id, String keyword, String matchType, UUID categoryId, String groupName, String categoryName,
            String nature, boolean isDefault) {}

    List<RuleView> selectRules(@Param("ledgerId") UUID ledgerId);

    /** 이 가계부의 소분류인지 — 그 소분류의 대분류 종류(income/saving/consumption), 없으면 null */
    String selectCategoryGroupType(@Param("ledgerId") UUID ledgerId, @Param("categoryId") UUID categoryId);

    int deleteUserRuleByKeyword(@Param("ledgerId") UUID ledgerId, @Param("keyword") String keyword);

    /** 사용자 규칙 중 가장 작은 priority(가장 먼저 적용), 없으면 null */
    Integer selectMinUserPriority(@Param("ledgerId") UUID ledgerId);

    void insertUserRule(
            @Param("id") UUID id, @Param("ledgerId") UUID ledgerId, @Param("keyword") String keyword,
            @Param("matchType") String matchType, @Param("categoryId") UUID categoryId, @Param("nature") String nature,
            @Param("priority") int priority, @Param("userId") UUID userId);

    int deleteRule(@Param("ledgerId") UUID ledgerId, @Param("id") UUID id);
}
