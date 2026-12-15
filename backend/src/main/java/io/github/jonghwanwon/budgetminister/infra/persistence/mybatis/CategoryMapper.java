package io.github.jonghwanwon.budgetminister.infra.persistence.mybatis;

import java.util.List;
import java.util.UUID;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/**
 * 항목 관리(대분류·소분류) 조회·변경 (resources/mapper/CategoryMapper.xml).
 * 합치기·옮기기는 여러 테이블을 한꺼번에 바꾸므로 내역·규칙과 같은 MyBatis로 둔다. 모든 쿼리는 가계부(ledgerId) 범위.
 */
@Mapper
public interface CategoryMapper {

    /** 분류 트리 한 줄(소분류 하나) + 소분류별 내역 건수. 소분류 없는 대분류는 id가 null인 줄 하나 */
    record TreeRow(
            UUID groupId, String groupName, String groupType, boolean groupProtected, UUID id, String name,
            String nature, boolean settlement, int count) {}

    record GroupRow(UUID id, String name, String type, boolean isProtected) {}

    record CategoryRow(UUID id, UUID groupId, String groupType, String name, String nature) {}

    List<TreeRow> selectTree(@Param("ledgerId") UUID ledgerId);

    // ----- 대분류

    /** 이 가계부의 대분류 전체(화면 순서) */
    List<GroupRow> selectGroups(@Param("ledgerId") UUID ledgerId);

    GroupRow selectGroup(@Param("ledgerId") UUID ledgerId, @Param("id") UUID id);

    int countGroupName(@Param("ledgerId") UUID ledgerId, @Param("name") String name, @Param("exceptId") UUID exceptId);

    int selectMaxGroupSort(@Param("ledgerId") UUID ledgerId);

    void insertGroup(
            @Param("id") UUID id, @Param("ledgerId") UUID ledgerId, @Param("name") String name, @Param("type") String type,
            @Param("sortOrder") int sortOrder);

    int updateGroupName(@Param("ledgerId") UUID ledgerId, @Param("id") UUID id, @Param("name") String name);

    void updateGroupSort(@Param("ledgerId") UUID ledgerId, @Param("id") UUID id, @Param("sortOrder") int sortOrder);

    /** 대분류의 내역 수(모든 소분류 합) */
    int countGroupTransactions(@Param("ledgerId") UUID ledgerId, @Param("groupId") UUID groupId);

    /** 대분류의 소분류를 가리키는 정기 항목 수 */
    int countGroupRecurring(@Param("ledgerId") UUID ledgerId, @Param("groupId") UUID groupId);

    /** 모아보기 필터의 대분류 전체 조건을 대상 대분류로 복사(이미 있으면 건너뜀). 원본 조건은 대분류 삭제 때 함께 지워진다 */
    void copyGroupViewFilters(@Param("fromGroupId") UUID fromGroupId, @Param("toGroupId") UUID toGroupId);

    void deleteGroupCategories(@Param("ledgerId") UUID ledgerId, @Param("groupId") UUID groupId);

    void deleteGroup(@Param("ledgerId") UUID ledgerId, @Param("id") UUID id);

    // ----- 소분류

    /** 이 가계부의 소분류(대분류 종류 포함). 없으면 null */
    CategoryRow selectCategory(@Param("ledgerId") UUID ledgerId, @Param("id") UUID id);

    /** 대분류의 소분류 전체(화면 순서) */
    List<CategoryRow> selectCategories(@Param("ledgerId") UUID ledgerId, @Param("groupId") UUID groupId);

    int countCategoryName(@Param("groupId") UUID groupId, @Param("name") String name, @Param("exceptId") UUID exceptId);

    int selectMaxCategorySort(@Param("groupId") UUID groupId);

    void insertCategory(
            @Param("id") UUID id, @Param("groupId") UUID groupId, @Param("name") String name,
            @Param("nature") String nature, @Param("sortOrder") int sortOrder);

    void updateCategoryName(@Param("id") UUID id, @Param("name") String name);

    void updateCategoryNature(@Param("id") UUID id, @Param("nature") String nature);

    void updateCategorySort(@Param("id") UUID id, @Param("sortOrder") int sortOrder);

    void deleteCategory(@Param("id") UUID id);

    int countTransactions(@Param("ledgerId") UUID ledgerId, @Param("categoryId") UUID categoryId);

    int countRecurring(@Param("ledgerId") UUID ledgerId, @Param("categoryId") UUID categoryId);

    /** 구분 변경(FR-CAT-08): 이 소분류에서 구분이 from이던 내역만 to로. 예외로 다르게 지정한 내역은 그대로 */
    int updateTransactionNature(
            @Param("ledgerId") UUID ledgerId, @Param("categoryId") UUID categoryId, @Param("from") String from,
            @Param("to") String to, @Param("userId") UUID userId);

    /** 내역 옮기기. nature가 있으면 구분도 그 값으로(소분류 삭제), null이면 구분은 그대로(대분류 합치기) */
    int moveTransactions(
            @Param("ledgerId") UUID ledgerId, @Param("from") UUID from, @Param("to") UUID to,
            @Param("nature") String nature, @Param("userId") UUID userId);

    /** 분류 규칙 대상 옮기기(기본 규칙 포함) */
    int moveRules(@Param("ledgerId") UUID ledgerId, @Param("from") UUID from, @Param("to") UUID to);

    /** 정기 항목 대상 옮기기 */
    int moveRecurring(@Param("ledgerId") UUID ledgerId, @Param("from") UUID from, @Param("to") UUID to);

    /** 모아보기 필터의 소분류 조건을 대상 소분류로 복사(이미 있으면 건너뜀). 원본 조건은 소분류 삭제 때 함께 지워진다 */
    void copyViewFilters(@Param("from") UUID from, @Param("to") UUID to, @Param("toGroupId") UUID toGroupId);
}
