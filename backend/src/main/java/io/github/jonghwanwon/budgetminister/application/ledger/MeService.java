package io.github.jonghwanwon.budgetminister.application.ledger;

import io.github.jonghwanwon.budgetminister.application.CurrentUser;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.LedgerMapper;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** GET /me 내용 (06_API_명세.md). 그룹·초대는 아직 없어 비어 있다(WBS 2.1-1) */
@Service
public class MeService {

    public record UserView(UUID id, String name, String email) {}

    public record LedgerView(UUID id, String name, long monthlySavingGoal) {}

    public record MeView(UserView user, LedgerView ledger, Object group, List<Object> invitations) {}

    private final CurrentUser me;
    private final LedgerMapper ledgers;

    public MeService(CurrentUser me, LedgerMapper ledgers) {
        this.me = me;
        this.ledgers = ledgers;
    }

    @Transactional(readOnly = true)
    public MeView me() {
        LedgerMapper.UserRow u = ledgers.findUser(me.userId()).orElseThrow();
        LedgerMapper.LedgerRow l = ledgers.findPersonalLedger(me.userId()).orElseThrow();
        return new MeView(new UserView(u.id(), u.name(), u.email()), new LedgerView(l.id(), l.name(), l.monthlySavingGoal()), null, List.of());
    }
}
