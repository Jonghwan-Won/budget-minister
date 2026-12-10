package io.github.jonghwanwon.budgetminister.domain.importing;

import io.github.jonghwanwon.budgetminister.domain.ledger.Nature;
import java.text.Normalizer;
import java.util.Locale;
import java.util.UUID;

/**
 * 분류 규칙 하나 (02_도메인_규칙.md 4절).
 * 비교 전 양쪽을 정규화한다: NFKC → 소문자, 연속 공백 1칸, 앞뒤 공백 제거. 단 키워드 끝 공백은 남긴다("CU " = CU 다음 공백).
 *
 * @param nature 사용자 규칙의 구분. null이면 소분류 구분을 따른다(기본 규칙)
 */
public record Rule(String keyword, MatchType matchType, UUID categoryId, Nature nature) {

    public boolean matches(String text) {
        String t = normalizeText(text);
        String k = normalizeKeyword(keyword);
        if (k.isBlank()) return false;
        return switch (matchType) {
            case CONTAINS -> t.contains(k);
            case EQUALS -> t.equals(k.strip());
            case PREFIX -> t.startsWith(k);
        };
    }

    static String normalizeText(String s) {
        return collapse(s).strip();
    }

    /** 키워드는 앞 공백만 지운다. 끝 공백은 의미가 있어 한 칸으로 줄여 남긴다 */
    static String normalizeKeyword(String s) {
        return collapse(s).stripLeading();
    }

    private static String collapse(String s) {
        if (s == null) return "";
        return Normalizer.normalize(s, Normalizer.Form.NFKC).toLowerCase(Locale.ROOT).replaceAll("\\s+", " ");
    }
}
