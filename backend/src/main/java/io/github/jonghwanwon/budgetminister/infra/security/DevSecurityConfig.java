package io.github.jonghwanwon.budgetminister.infra.security;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy;

/**
 * dev 프로필 전용 보안 설정(결정 2026-12-10: 로그인 전, 내 PC 전용).
 * <ul>
 *   <li>로그인 없이 /api/** 허용 — 대신 서버는 127.0.0.1에만 열린다(application-dev.yml server.address).</li>
 *   <li>CSRF는 설계대로 켠다: 쿠키 XSRF-TOKEN → 헤더 X-XSRF-TOKEN (SPA 방식).</li>
 * </ul>
 * Google 로그인(WBS 0.5·2.1)을 붙일 때 운영용 설정으로 바꾸고 이 클래스는 지운다.
 */
@Configuration(proxyBeanMethods = false)
@Profile("dev")
class DevSecurityConfig {

    @Bean
    SecurityFilterChain devApi(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(a -> a.requestMatchers("/api/**").permitAll().anyRequest().denyAll())
                .csrf(c -> c.spa())
                .httpBasic(b -> b.disable())
                .formLogin(f -> f.disable())
                .headers(h -> h.referrerPolicy(r -> r.policy(ReferrerPolicy.SAME_ORIGIN)));
        return http.build();
    }
}
