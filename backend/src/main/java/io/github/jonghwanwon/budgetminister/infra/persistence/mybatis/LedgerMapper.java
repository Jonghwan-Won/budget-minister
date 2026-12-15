package io.github.jonghwanwon.budgetminister.infra.persistence.mybatis;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/** 회원·로그인 수단·개인 가계부·기본 분류 체계 만들기 (resources/mapper/LedgerMapper.xml). 분류 수십 건을 한 번에 넣어 MyBatis */
@Mapper
public interface LedgerMapper {

    record UserRow(UUID id, String name, String email) {}

    record LedgerRow(UUID id, String name, long monthlySavingGoal) {}

    record CategoryGroupInsert(UUID id, String name, String type, boolean isProtected, int sortOrder) {}

    record CategoryInsert(UUID id, UUID groupId, String name, String nature, int sortOrder, boolean isSettlement) {}

    record RuleInsert(UUID id, String keyword, String matchType, UUID categoryId, int priority) {}

    /** 로그인 수단(provider, subject)으로 회원 찾기 */
    Optional<UserRow> findUserByIdentity(@Param("provider") String provider, @Param("subject") String subject);

    Optional<UserRow> findUser(@Param("userId") UUID userId);

    void insertUser(@Param("id") UUID id, @Param("email") String email, @Param("name") String name);

    void insertIdentity(
            @Param("userId") UUID userId, @Param("provider") String provider, @Param("subject") String subject,
            @Param("email") String email, @Param("emailVerified") boolean emailVerified);

    /** 로그인할 때마다 회원·로그인 수단의 마지막 로그인 시각 갱신 */
    void touchLogin(@Param("userId") UUID userId, @Param("provider") String provider);

    Optional<LedgerRow> findPersonalLedger(@Param("userId") UUID userId);

    void insertPersonalLedger(@Param("id") UUID id, @Param("userId") UUID userId, @Param("name") String name);

    void insertCategoryGroups(@Param("ledgerId") UUID ledgerId, @Param("groups") List<CategoryGroupInsert> groups);

    void insertCategories(@Param("categories") List<CategoryInsert> categories);

    void insertRules(@Param("ledgerId") UUID ledgerId, @Param("userId") UUID userId, @Param("rules") List<RuleInsert> rules);
}
