plugins {
    kotlin("jvm") version "2.4.21"
    kotlin("plugin.spring") version "2.4.21"
    kotlin("plugin.jpa") version "2.4.21"
    id("org.springframework.boot") version "4.2.0"
    id("io.spring.dependency-management") version "1.1.7"
    // TODO(정적 분석): ktlint-gradle 15.0.0 + ktlint 1.8.0이 Kotlin 2.4.21/JDK 25 환경에서
    // "Extensions storage is not registered"로 실패해 보류. Spotless(격리 실행) 또는 ktlint CLI(CI)로 재도입 검토.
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

    // Kotlin
    implementation("org.jetbrains.kotlin:kotlin-reflect")
    implementation("tools.jackson.module:jackson-module-kotlin")

    // 단위 테스트 (로컬·CI) — DB·Spring 컨텍스트 없이
    testImplementation("org.jetbrains.kotlin:kotlin-test-junit5")
    testImplementation("org.junit.jupiter:junit-jupiter")
    testImplementation("org.assertj:assertj-core")
    testImplementation("io.mockk:mockk:1.14.13")
    testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

kotlin {
    compilerOptions {
        freeCompilerArgs.addAll(
            "-Xjsr305=strict",
            "-java-parameters", // MyBatis 생성자 인자 이름 매핑
        )
    }
}

allOpen {
    annotation("jakarta.persistence.Entity")
    annotation("jakarta.persistence.MappedSuperclass")
    annotation("jakarta.persistence.Embeddable")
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
                implementation("org.jetbrains.kotlin:kotlin-test-junit5")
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
