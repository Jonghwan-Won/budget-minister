package io.github.jonghwanwon.budgetminister.config;

import io.github.jonghwanwon.budgetminister.application.ledger.SeedData;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
class SeedConfig {

    /** 기본 분류·규칙·뱅샐 매핑. 시작할 때 한 번 읽는다 */
    @Bean
    SeedData seedData() {
        return new SeedData();
    }
}
