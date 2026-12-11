package io.github.jonghwanwon.budgetminister.domain.user;

import java.util.Locale;

/**
 * 로그인 수단 제공자. DB enum {@code auth_provider}와 같은 값(소문자).
 * LOCAL은 로그인 전 로컬 모드의 개발 사용자 전용(dev 프로필).
 */
public enum AuthProvider {
    GOOGLE,
    KAKAO,
    NAVER,
    APPLE,
    LOCAL;

    public String db() {
        return name().toLowerCase(Locale.ROOT);
    }

    public static AuthProvider fromDb(String value) {
        return valueOf(value.toUpperCase(Locale.ROOT));
    }
}
