package io.github.jonghwanwon.budgetminister;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

/** 앱 전체(Spring Boot 4.2 + JPA + MyBatis 4.1 + Flyway + Security)가 실제 PostgreSQL로 뜨는지 확인. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
class BudgetMinisterApplicationTests {

    @Test
    void contextLoads() {
    }
}
