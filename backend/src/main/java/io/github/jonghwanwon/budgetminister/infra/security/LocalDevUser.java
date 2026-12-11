package io.github.jonghwanwon.budgetminister.infra.security;

import io.github.jonghwanwon.budgetminister.application.CurrentUser;
import io.github.jonghwanwon.budgetminister.application.ledger.LedgerSetupService;
import io.github.jonghwanwon.budgetminister.application.ledger.LedgerSetupService.UserLedger;
import io.github.jonghwanwon.budgetminister.domain.user.AuthProvider;
import java.util.UUID;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * 로그인 전 임시: dev 프로필에서 모든 요청을 로컬 사용자 한 명("나")으로 처리한다(결정 2026-12-10, 내 PC 전용).
 * 서버는 127.0.0.1에만 열린다(application-dev.yml). Google 로그인(WBS 0.5·2.1)이 생기면 이 클래스를 지운다.
 */
@Component
@Profile("dev")
public class LocalDevUser implements CurrentUser, ApplicationRunner {

    static final String SUBJECT = "local-dev";

    private final LedgerSetupService setup;
    private volatile UserLedger current;

    public LocalDevUser(LedgerSetupService setup) {
        this.setup = setup;
    }

    @Override
    public void run(ApplicationArguments args) {
        current = setup.ensure(AuthProvider.LOCAL, SUBJECT, "me@localhost", "나");
    }

    @Override
    public UUID userId() {
        return current().userId();
    }

    @Override
    public UUID ledgerId() {
        return current().ledgerId();
    }

    private UserLedger current() {
        UserLedger c = current;
        if (c == null) throw new IllegalStateException("로컬 사용자가 아직 준비되지 않음");
        return c;
    }
}
