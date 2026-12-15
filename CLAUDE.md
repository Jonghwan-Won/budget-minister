# CLAUDE.md — 가계부장관

각자 개인 가계부를 쓰고, 함께 볼 사람(커플·가족 N명)과는 그룹 가계부로 공유한 내역을 합쳐 보는 가계부 웹앱. 뱅크샐러드 엑셀을 가져와 내 분류로 자동 분류·검증하고, 월간 시트와 연간 결산을 보여 준다.
이 파일은 공개 저장소에 올라갈 수 있다. **개인 환경 정보(주소·이메일·NAS 경로·키)는 여기에 쓰지 않는다.**

## 설계 문서
- 설계 문서는 별도 private 저장소 `budget-minister-docs`에 있고, 로컬에서는 `../budget-minister-docs/`에 clone되어 있다(없으면 이 파일만 따른다).
- 작업 전에 해당 문서를 읽는다. 문서와 코드가 다르면 **임의로 고르지 말고 사용자에게 묻는다.**

| 작업 | 먼저 읽을 문서 |
|---|---|
| 계산식·업무 규칙(집계, 무지출, 정기 항목, 예산, 규칙 매칭) | `02_도메인_규칙.md` |
| 테이블·컬럼·제약 | `03_데이터모델_ERD.md`, `schema.sql` |
| 화면 구성·문구 | `04_화면설계서.md` |
| 엑셀 가져오기(파싱·분류·중복 판정·반영·되돌리기) | `05_엑셀가져오기_설계.md` |
| API 경로·요청·응답·오류 코드 | `06_API_명세.md` |
| 스택·버전·JPA/MyBatis 기준·보안·배포 | `07_시스템아키텍처.md` |
| 테스트 기대값(픽스처 A·B·C, AGG, REC, BUD, RULE) | `08_테스트시나리오.md` |
| 작업 순서·범위 | `09_개발계획_WBS.md` |
| 결정 이력·남은 확인 사항 | `00_README.md` |

동작이 애매하면 프로토타입(원래 HTML 가계부)의 동작을 기준으로 삼는다. 프로토타입과 다르게 결정한 것은 문서에 "결정"으로 적혀 있다.

## 저장소 구조
```
backend/    Spring Boot 4.2 · Java 25 · Gradle(Groovy DSL, `build.gradle`)
frontend/   Next.js 16 · TypeScript · Node 26 · Yarn 4
deploy/     docker-compose(운영 / 개발 DB), Tailscale serve 설정, 백업 스크립트 — 값은 전부 자리표시자
```
정확한 버전의 기준은 `backend/build.gradle`, `backend/gradle/wrapper/gradle-wrapper.properties`, `frontend/package.json`(`packageManager`, `engines`), `frontend/.nvmrc`다. 이 파일의 숫자와 다르면 빌드 파일이 맞다.
- 백엔드 패키지: `io.github.jonghwanwon.budgetminister`. Spring Boot 4는 스타터 이름이 바뀌었다(`spring-boot-starter-webmvc`, `-flyway`, `-security-oauth2-client`, 테스트는 `-webmvc-test` 등 모듈별). Jackson 3(`tools.jackson.*`), Testcontainers 2(`org.testcontainers.postgresql.PostgreSQLContainer`).
- MyBatis starter 4.1.0은 Boot 4.1 기준 빌드라 Boot 4.2에서 동작은 `integrationTest`(CI)로 확인한다.
- 프론트: Next.js 16은 학습 데이터와 다를 수 있다. 코드를 쓰기 전에 `frontend/node_modules/next/dist/docs/`의 해당 문서를 확인한다(`frontend/AGENTS.md`).

## 명령어
Windows에서는 `./gradlew` 대신 `gradlew.bat`.

```bash
# 백엔드 (backend/)
./gradlew bootRun                 # 개발 실행 (SPRING_PROFILES_ACTIVE=dev → NAS 개발 DB, 127.0.0.1 전용, 로그인 없이 로컬 사용자 "나")
./gradlew test                    # 단위 테스트 (DB 불필요, 로컬에서 실행)
./gradlew integrationTest         # 통합 테스트 (Testcontainers — Docker 필요, CI에서 실행)
./gradlew build                   # 전체 빌드 (integrationTest 제외하려면 -x integrationTest)
# 정적 분석 도구는 아직 없음 — Java 기준 도구 도입은 사용자와 정한 뒤 추가(build.gradle의 TODO)

# 프론트 (frontend/)
yarn install --immutable
yarn dev                          # http://127.0.0.1:3000 (이 PC에서만 열림), /api/* 는 localhost:8080 으로 프록시
yarn test                         # Vitest (설정: vitest.config.mts)
yarn lint
yarn build
yarn e2e                          # (M4에서 추가) Playwright (CI에서 실행 — 백엔드 e2e 프로필 + CI DB)
yarn gen:api                      # (M2에서 추가) 백엔드 OpenAPI(/api/docs) → src/api/schema.d.ts 재생성
```
코드를 바꾼 뒤에는 관련 테스트와 정적 분석을 돌리고, 결과(실패 포함)를 그대로 보고한다.

## 아키텍처 규칙

### 백엔드 계층
```
api/            @RestController, 요청·응답 DTO, 오류 처리(@RestControllerAdvice)
application/    서비스(@Transactional). 구현이 둘 이상일 때만 interface + Impl
domain/         순수 Java 계산·규칙. Spring·JPA·MyBatis import 금지
infra/persistence/jpa/       JPA 엔티티·리포지토리 (단순 CRUD)
infra/persistence/mybatis/   Mapper 인터페이스·결과 record·TypeHandler (+ resources/mapper/*.xml)
infra/security/  Spring Security, 허용 목록, CSRF, 레이트 리밋
```
- 컨트롤러는 얇게: 검증 → 서비스 호출 → DTO 반환. 엔티티를 응답으로 내보내지 않는다.
- 계산·분류 로직은 `domain/`에 두고 서비스는 조회·저장과 조립만 한다.

### JPA와 MyBatis 나누기
하나라도 해당하면 **MyBatis**, 아니면 **JPA**:
1. 집계·통계(`SUM`/`COUNT`/`GROUP BY`/`FILTER`) — 결과가 엔티티가 아닌 숫자 표
2. 대량 쓰기(수십 건 이상 insert/update/delete)
3. PostgreSQL 전용 기능(`ON CONFLICT`, 배열, CTE, 윈도 함수)
4. 여러 테이블을 엮은 읽기 전용 화면 데이터, 동적 조건 목록
5. JPA로 성능 문제가 생겼고 fetch join으로 간단히 안 풀릴 때

QueryDSL은 쓰지 않는다. 새 라이브러리가 필요하다고 판단되면 추가하기 전에 사용자에게 묻는다.

### 트랜잭션
- 가져오기 반영·되돌리기, 분류 합치기·이동은 **서비스 메서드 하나 = 트랜잭션 하나**.
- 같은 트랜잭션에서 JPA로 바꾼 뒤 MyBatis를 쓰기 전에 `entityManager.flush()`. MyBatis로 바꾼 행을 JPA로 다시 읽을 땐 `clear()` 또는 새로 조회. 가능하면 한 유스케이스에서는 한 방식만.
- `spring.jpa.open-in-view=false`, `ddl-auto=validate`. 2차 캐시·Redis는 쓰지 않는다.

### Java + JPA
- 엔티티는 일반 `class`(record 금지). JPA용 `protected` 기본 생성자를 둔다. `equals`/`hashCode`는 id만, `toString`에 연관 필드 금지.
- public setter를 두지 않는다. 바뀌는 필드만 `final` 없이 두고, 변경은 의미 있는 메서드(`rename()`, `reclassify()`)로.
- id는 앱에서 생성한 UUID(not null) + `Persistable` 공통 `BaseEntity`.
- 연관관계 최소화: 대부분 id로 참조. 필요하면 `@ManyToOne(fetch = LAZY)`만, 양방향·컬렉션 매핑 금지.
- 조회 결과 없음은 `Optional`로 반환(Spring Data 기본). 필드·파라미터에는 `Optional`을 쓰지 않는다.
- 요청·응답 DTO는 `record`. 검증 어노테이션(`@NotNull` 등)은 record 컴포넌트에 붙인다.
- Lombok은 쓰지 않는다(새 라이브러리 — 필요하면 먼저 사용자에게 묻는다).

### Java + MyBatis
- 결과 타입은 전용 `record`(엔티티와 섞지 않음). 파라미터는 `@Param` 명시.
- `map-underscore-to-camel-case`, `arg-name-based-constructor-auto-mapping` 사용. UUID·enum·`YearMonth`·`text[]`는 등록된 TypeHandler 사용.
- 대량 insert는 1,000건 단위로 나눈다.

### SQL 작성 스타일 (MyBatis XML, Flyway 이후 쿼리, 예시 SQL 모두)
```sql
   SELECT A.id
        , A.tx_date
        , B.name
     FROM TRANSACTIONS  A
LEFT JOIN CATEGORY      B
       ON A.category_id = B.id
    WHERE 1=1
      AND A.ledger_id = #{ledgerId}
      AND A.kind <> 'hidden'
    ORDER
       BY A.tx_date DESC
        , A.tx_time DESC
```
- 키워드는 대문자, **오른쪽 정렬**(가장 긴 키워드 끝에 맞춰 본문 시작 열을 통일).
- 컬럼은 한 줄에 하나, **앞 쉼표**(`, A.tx_date`).
- 테이블명 대문자 + 짧은 대문자 별칭(`A`, `B` …)을 열 맞춰 쓰고, 모든 컬럼에 별칭을 붙인다. 컬럼명은 소문자 snake_case.
- `ON`은 조인 아래 별도 줄. `WHERE 1=1` 다음 조건마다 `AND …` 한 줄(MyBatis `<if>`와 그대로 맞물림).
- `ORDER` / `BY`는 두 줄로 나누고, 정렬 방향(`ASC`/`DESC`)은 항상 적는다.
- 예시에 없는 절(`GROUP BY`, `HAVING`, `INSERT`, `UPDATE`, 서브쿼리)도 같은 원칙(오른쪽 정렬·앞 쉼표·별칭)으로 쓴다.
- PostgreSQL은 따옴표 없는 식별자를 소문자로 읽으므로 대문자 테이블명도 그대로 동작한다.

### 데이터베이스
- 스키마 변경은 **새 Flyway 파일**(`V{n}__설명.sql`)로만. 이미 적용된 마이그레이션 파일은 수정하지 않는다.
- 테이블·컬럼을 추가하거나 뜻을 바꾸면 같은 마이그레이션에 **한국어 주석**(`COMMENT ON TABLE/COLUMN`)도 단다(V3 기준). `budget-minister-docs/schema.sql`도 같이 맞춘다.
- 회원은 `app_user`, 로그인 수단은 `user_identity(provider, subject)`로 찾는다(V4). 같은 이메일이어도 다른 수단을 자동으로 합치지 않는다.
- 마이그레이션은 추가 위주로 작성해 이전 버전 앱과 호환되게 한다(컬럼 삭제·이름 변경은 사용자와 상의).

### 프론트엔드
- 화면 전용. DB나 백엔드 내부에 직접 접근하지 않고 `/api/v1/*`만 호출한다.
- API 호출은 `src/api/`의 생성 타입 + fetch 래퍼로만(CSRF 헤더 `X-XSRF-TOKEN`, 401 → `/login`). API가 바뀌면 `yarn gen:api`.
- 금액·비율 계산을 화면에서 다시 하지 않는다. 서버 값을 표시만 한다(표시 함수 `won`/`man`/`m1`은 `src/lib/money.ts`).
- 엑셀 파싱(`src/features/import/parse.ts`)은 브라우저에서만. 원본 파일을 서버로 보내지 않고, "가계부" 시트만 읽으며 "뱅샐현황" 시트는 열지 않는다.
- 디자인: 흰 바탕·검정·시그널 레드, 숫자는 Archivo(`.num`)·본문은 Noto Sans KR, 컨트롤 최소 높이 44px, 모서리 0, 폭 360px에서 가로 스크롤 없음. 토큰은 `04_화면설계서.md` 7절 → `src/app/globals.css`.
- 스타일은 **Tailwind CSS 4 + shadcn/ui**. 색은 토큰 유틸(`text-signal`, `bg-soft`, `border-line`, `text-mut`, `bg-fixed`)만 쓰고 임의 색(hex)을 컴포넌트에 직접 쓰지 않는다. MUI 등 다른 UI 라이브러리·CSS Modules는 쓰지 않는다.
- **공통 UI 기준은 `frontend/UI_GUIDE.md`**(부품 목록·variant·모양 규칙), 견본은 개발 서버 `/guide`. 화면을 만들기 전에 읽고, 있는 부품(`Button`, `Field`, `CheckField`, `Segmented`, `ConfirmDialog`, `EmptyState`, `Notice` …)을 먼저 쓴다. 공통 부품을 바꾸면 `/guide`와 문서도 같이 고친다.
- shadcn 부품 추가: `yarn dlx shadcn@4.24.1 add <이름>` → `src/components/ui`. **추가 후 `cn` import가 `@/lib/utils`인지 확인**(CLI가 엉뚱한 npm 패키지 `cn`을 넣은 적이 있음)하고, UI_GUIDE.md 3절대로 `rounded-*`·`shadow-*`·애니메이션을 빼고 높이 44px·테두리 2px로 맞춘다.
- 공용 조각은 `src/components/kit.tsx`(KPI, 구분 칩, 사람 배지, 막대 목록), 화면별 코드는 `src/features/<화면>/`.
- **실제 화면과 데모를 나눈다**(결정 2026-12-10): 실제 가계부는 `src/app/(app)/*` + `src/features/<화면>/`(백엔드 API만 사용), 더미 데이터 데모는 `/demo`(`src/app/demo/*` + `src/demo/<화면>/` + `src/mocks/`). 실제 화면 탭에는 백엔드가 준비된 화면만 둔다. 실제 화면에서 `src/mocks`를 import하지 않는다.
- `src/mocks/`는 데모용 가짜 API(2026-01-01~12-31 더미 데이터, 응답 형태는 06장). 집계는 mocks 안에서만 하고 화면 컴포넌트는 표시만 한다. 화면이 실제로 옮겨 가면 데모 쪽도 정리한다.
- 서비스 워커는 정적 파일만 캐시하고 `/api/**` 응답은 캐시하지 않는다.

## 도메인 핵심 (자세한 건 02장)
- 금액은 원 단위 **정수(`long` / bigint)**. `Double`·`Float` 금지. 환불은 음수 지출.
- 지출 구분은 `저축성`·`고정`·`변동`, 수입은 `수입`. 이체·숨김은 어떤 합계에도 넣지 않는다.
- 모은 돈 = 수입 − 고정 − 변동 (= 저축성 + 잔액).
- 날짜·시간은 Asia/Seoul 기준, `LocalDate`/`LocalTime`/`YearMonth`로 다룬다(`Clock` 주입해서 "오늘"을 테스트 가능하게).
- 가계부는 `ledger(type = personal | group)`: 사용자당 개인 가계부 1개 + 활성 그룹 최대 1개. 내역은 개인 가계부에만 저장하고 그룹에는 `shared_group_id`로 공유한다(복사 없음, 02장 9절).
- 그룹 구성원은 N명. 인원·호칭(남편/아내 등)을 하드코딩하지 않고 구성원 목록과 호칭(`display_name`)으로 만든다.

## 보안·개인정보 (반드시 지킬 것)
- 모든 조회·변경은 **현재 사용자의 가계부 범위로** 제한한다. 개인 가계부는 `ledger_id = #{ledgerId}`, 그룹 화면은 `shared_group_id = #{groupId}`(+ 지금 그 그룹 구성원인지 확인). 내역·정기 항목·부채·예적금은 **주인만** 고친다.
- 로그에 내역 내용·금액·이메일 원문을 남기지 않는다(건수·소요 시간·id만).
- 비밀값·`.env`·실제 이메일·주소·Tailscale 키·NAS 경로·운영 백업·실제 엑셀을 커밋하지 않는다. 예시는 `.env.example`에 자리표시자로.
- 테스트 코드는 NAS 개발 DB·운영 DB에 연결하지 않는다. DB가 필요한 테스트는 `integrationTest`(Testcontainers)에 두고 CI에서 돌린다. 개발 PC에는 Docker가 없다. 개발 DB는 사람이 쓰는 용도다.
- **운영 DB 배포 전까지는 NAS 개발 DB에 사용자의 실제 뱅크샐러드 데이터를 넣어 쓴다**(결정 2026-12-10). 그래서 개발 DB 데이터도 실데이터로 다룬다: 로그·커밋·테스트 픽스처·스크린샷에 내용·금액을 남기지 않고, 개발 DB를 초기화(`flyway clean`)하거나 지우는 작업은 먼저 사용자에게 묻는다. 운영 배포 때 운영 DB로 옮기는 방법은 사용자와 정한다.
- 로그인(WBS 0.5·2.1) 전까지 백엔드 dev 프로필은 로그인 없이 로컬 사용자 한 명으로 동작하고 127.0.0.1에만 열린다(`LocalDevUser`, `DevSecurityConfig`). 이 PC 밖(Tailscale·NAS)에 백엔드를 띄우려면 로그인부터 붙인다.
- 인증 없이 열리는 경로를 늘리거나 보안 설정(CSRF, 허용 목록, 레이트 리밋, 보안 헤더)을 약하게 바꿔야 하면 먼저 사용자에게 묻는다.
- `e2e` 프로필 전용 테스트 로그인은 운영 프로필에서 빈(bean)이 등록되지 않아야 한다.

## 테스트
- `domain/` 변경에는 단위 테스트(JUnit 5 + AssertJ)를 같이 쓴다. 테스트 이름은 `@DisplayName`에 한국어로. 기대값은 `08_테스트시나리오.md`의 표를 그대로 옮긴다(픽스처는 `src/test/resources/fixtures/`).
- MyBatis XML 쿼리는 `integrationTest`에서 한 번 이상 실제로 실행한다. 다른 사용자·다른 그룹 데이터, 공유 안 한 내역이 섞여 나오지 않는지도 확인한다.
- 로컬에서는 `./gradlew test`(단위)와 `yarn test`만 돌릴 수 있다. 통합·E2E 결과는 push 후 GitHub Actions에서 확인하고, 아직 확인 전이면 "CI 미확인"이라고 보고한다.
- 테스트를 통과시키려고 기대값이나 단언을 바꾸지 않는다. 기대값이 틀렸다고 판단되면 근거와 함께 사용자에게 묻는다.

## 작업 방식
- 작은 단위로 바꾼다. 커밋·푸시는 사용자가 요청할 때만.
- 커밋 메시지는 **한 줄**, `타입: 설명` 형식으로 짧게. 본문은 꼭 필요할 때만.
  - 타입: `feat`(기능), `fix`(버그), `refactor`, `test`, `docs`, `chore`(빌드·설정·의존성), `style`(포맷)
  - 예: `feat: 정기 항목 자동 매칭 추가`, `fix: 무지출일 기준일 계산 오류 수정`
- 의존성 추가, 스키마 변경, 배포 파일(`deploy/`) 변경, 보안 설정 변경은 하기 전에 사용자에게 확인한다.
- 설계와 다르게 구현해야 할 이유가 생기면 구현 전에 사용자와 정하고, 사용자가 `budget-minister-docs`의 결정 기록을 갱신할 수 있게 바뀐 내용을 요약해 준다.
- 사용자에게 보여 주는 문구와 커밋 설명은 한국어, 코드 식별자·커밋 타입 접두어는 영어.
