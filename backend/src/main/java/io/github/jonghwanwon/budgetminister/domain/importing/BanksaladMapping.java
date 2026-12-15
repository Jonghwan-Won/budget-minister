package io.github.jonghwanwon.budgetminister.domain.importing;

import java.util.Map;

/**
 * 뱅크샐러드 대분류 → 우리 분류 매핑 (05_엑셀가져오기_설계.md 8절, seed/banksalad_mapping.json).
 *
 * @param expense           지출 대분류 → [대분류, 소분류]
 * @param income            수입 대분류 → 수입 소분류
 * @param incomeDefault     수입 매핑에 없을 때 소분류
 * @param transferOutgoing  나간 이체 중 분류할 뱅샐 대분류(저축·투자·대출) → [대분류, 소분류]
 * @param transferExcluded  항상 제외할 이체 대분류 → 제외 사유(카드대금)
 * @param fallback          분류를 못 찾았을 때 [대분류, 소분류]
 */
public record BanksaladMapping(
        Map<String, Target> expense,
        Map<String, String> income,
        String incomeDefault,
        Map<String, Target> transferOutgoing,
        Map<String, String> transferExcluded,
        Target fallback) {

    public static final String INCOME_GROUP = "수입";

    public record Target(String group, String name) {}
}
