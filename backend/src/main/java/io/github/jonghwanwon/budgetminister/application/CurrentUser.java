package io.github.jonghwanwon.budgetminister.application;

import java.util.UUID;

/**
 * 지금 요청한 사용자와 그 사람의 개인 가계부. 모든 조회·변경은 이 범위로 제한한다.
 * 지금은 dev 프로필의 로컬 사용자({@code LocalDevUser})만 있다. Google 로그인(WBS 0.5·2.1) 때 세션 기반 구현으로 바꾼다.
 */
public interface CurrentUser {

    UUID userId();

    UUID ledgerId();
}
