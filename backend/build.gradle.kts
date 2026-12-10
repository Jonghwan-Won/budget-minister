plugins {
    java
    id("org.springframework.boot") version "4.2.0"
    id("io.spring.dependency-management") version "1.1.7"
    // TODO(정적 분석): Java 기준 도구(Checkstyle·Spotless 등) 도입은 사용자와 정한 뒤 추가.
}

group = "io.github.jonghwanwon"
version = "0.0.1-SNAPSHOT"
description = "Budget Minister API"

java {
    toolchain {
        languageVersion = JavaLanguageVersion.of(25)
    }
}

repositories {
    mavenCentral()
}

dependencies {
    // Web · Security · Session
    implementation("org.springframework.boot:spring-boot-starter-webmvc")
    implementation("org.springframework.boot:spring-boot-starter-validation")
    implementation("org.springframework.boot:spring-boot-starter-security")
    implementation("org.springframework.boot:spring-boot-starter-security-oauth2-client")
    implementation("org.springframework.boot:spring-boot-starter-session-jdbc")
    implementation("org.springframework.boot:spring-boot-starter-actuator")

    // DB: JPA(단순 CRUD) + MyBatis(집계·대량 처리) + Flyway
    implementation("org.springframework.boot:spring-boot-starter-data-jpa")
    implementation("org.mybatis.spring.boot:mybatis-spring-boot-starter:4.1.0") // Boot 4.1 기준 빌드. 4.2 호환은 integrationTest로 확인
    implementation("org.springframework.boot:spring-boot-starter-flyway")
    implementation("org.flywaydb:flyway-database-postgresql")
    runtimeOnly("org.postgresql:postgresql")

    // 단위 테스트 (로컬·CI) — DB·Spring 컨텍스트 없이
    testImplementation("org.junit.jupiter:junit-jupiter")
    testImplementation("org.assertj:assertj-core")
    testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

tasks.withType<JavaCompile>().configureEach {
    options.encoding = "UTF-8"
    options.compilerArgs.add("-parameters") // MyBatis 생성자 인자 이름 매핑
}

// test = 단위(로컬에서 실행), integrationTest = DB 필요(Testcontainers, Docker 있는 CI에서 실행)
testing {
    suites {
        named<JvmTestSuite>("test") {
            useJUnitJupiter()
        }

        register<JvmTestSuite>("integrationTest") {
            useJUnitJupiter()
            dependencies {
                implementation(project())
                implementation("org.springframework.boot:spring-boot-starter-webmvc-test")
                implementation("org.springframework.boot:spring-boot-starter-security-test")
                implementation("org.springframework.boot:spring-boot-starter-data-jpa-test")
                implementation("org.springframework.boot:spring-boot-testcontainers")
                implementation("org.mybatis.spring.boot:mybatis-spring-boot-starter-test:4.1.0")
                implementation("org.testcontainers:testcontainers-junit-jupiter")
                implementation("org.testcontainers:testcontainers-postgresql")
                implementation("org.assertj:assertj-core")
                runtimeOnly("org.junit.platform:junit-platform-launcher")
            }
            targets {
                all {
                    testTask.configure { shouldRunAfter(tasks.named("test")) }
                }
            }
        }
    }
}
