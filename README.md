# 가계부장관

각자 개인 가계부를 쓰고, 함께 볼 사람(커플·가족)과는 **그룹 가계부**로 공유한 내역만 합쳐 보는 가계부 웹앱입니다.
뱅크샐러드에서 내보낸 엑셀을 가져와 **내 분류 체계로 자동 분류·검증**하고, 월간 시트와 연간 결산을 보여 줍니다.

> 개발 중인 개인 프로젝트입니다. 지금은 혼자 쓰는 로컬 모드로 동작하고, 로그인·그룹 기능은 만들고 있어요.
> 백엔드 없이 **더미 데이터 데모**(`/demo`)로 전체 화면을 볼 수 있습니다.

## 왜 만들었나
- 금융 앱의 자동 분류는 내 생활과 잘 맞지 않고, 엑셀로 직접 관리하면 매달 정리에 시간이 많이 듭니다.
- 이미 쓰고 있는 금융 서비스의 데이터를 그대로 가져오되, **분류·결산 기준은 내가 정하는** 가계부를 만들고 싶었습니다.
- 둘이 같이 쓰려면 "전부 공유"가 아니라 **공유할 것만 골라 합쳐 보는** 구조가 필요했습니다.

## 주요 기능
| 기능 | 내용 | 상태 |
|---|---|---|
| 엑셀 가져오기 | 브라우저에서 엑셀을 읽어 행 값만 서버로 보냄 → 규칙으로 자동 분류 → 신규·변경·의심·중복·제외 판정 → 검토 후 반영 | 동작 |
| 내역 | 직접 입력·수정·삭제, 주간 달력, 같은 내용 일괄 분류 변경 | 동작 |
| 월간 | 수입 = 지출 + 모은 돈 요약, 지출 달력, 대분류별 전월 대비, 날짜·항목 상세 | 동작 |
| 연간 | 월별 차트, 결산표, 세부 항목 TOP 10, 연말 예상, 수입 구성 | 동작 |
| 항목 관리 | 분류 추가·이름 변경·이동·합치기·삭제 | 동작 |
| 예산·정기 항목(고정지출 출금 확인)·메모 | 데모에서 미리 보기 | 개발 예정 |
| 그룹 가계부 | 구성원별 공유, 분류 연결, 합산 결산 | 데모에서 미리 보기 |
| 로그인 | Google 로그인 + 허용 목록 | 개발 예정 |

## 기술 스택
| 영역 | 사용 |
|---|---|
| 백엔드 | Java 25 · Spring Boot 4.2 · Gradle 9 · Spring Security · JPA(단순 CRUD) + MyBatis(집계·대량 쓰기) · Flyway |
| DB | PostgreSQL 18 |
| 프론트 | Next.js 16 (App Router) · TypeScript · React 19 · Tailwind CSS 4 · shadcn/ui · Node 26 · Yarn 4 |
| 테스트 | JUnit 5 + AssertJ · Testcontainers · Vitest |

## 구조
```
backend/    Spring Boot
  api/            컨트롤러, 요청·응답 DTO
  application/    서비스(트랜잭션 경계)
  domain/         순수 Java 계산·규칙 (집계, 분류 규칙, 중복 판정 …) — 스프링·DB 의존 없음
  infra/          JPA·MyBatis 저장소, 보안
frontend/   Next.js
  src/app/(app)/  실제 화면 (백엔드 /api/v1/* 만 사용)
  src/app/demo/   더미 데이터 데모 (src/mocks, 백엔드 없이 동작)
  src/features/   화면별 코드
  src/components/ 공통 UI (규칙: frontend/UI_GUIDE.md, 견본: 개발 서버의 /guide)
```
- 계산은 서버에서만 하고 화면은 표시만 합니다. 금액은 원 단위 정수(`long`)로 다룹니다.
- 개발 규칙(계층, JPA/MyBatis 기준, SQL 스타일, 보안)은 [`CLAUDE.md`](CLAUDE.md)에 있습니다.

## 실행

### 더미 데이터 데모 (백엔드·DB 없이)
```bash
cd frontend
yarn install --immutable
yarn dev            # http://127.0.0.1:3000/demo
```
2026년 1~12월 더미 내역(고정 시드로 매번 같은 결과)으로 연간·월간·내역·항목 관리·엑셀 가져오기·설정 화면을 볼 수 있습니다.
"철수"로 로그인한 상태이고, 위쪽 전환 버튼으로 철수 개인 가계부와 그룹("우리집")을 오갈 수 있어요.

### 실제 화면 (백엔드 + DB)
준비물: JDK 25, PostgreSQL 18, Node 26

```bash
# 1) 백엔드 — 접속 정보는 환경변수로 (예시 값)
cd backend
export SPRING_PROFILES_ACTIVE=dev
export SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/budget_minister_dev
export SPRING_DATASOURCE_USERNAME=...
export SPRING_DATASOURCE_PASSWORD=...
./gradlew bootRun   # 127.0.0.1:8080, 시작할 때 Flyway가 스키마를 만듦

# 2) 프론트
cd frontend
cp .env.example .env.local   # API_ORIGIN=http://127.0.0.1:8080
yarn dev                     # http://127.0.0.1:3000
```
- `dev` 프로필은 로그인 없이 로컬 사용자 한 명으로 동작합니다. 그래서 백엔드와 프론트 모두 **이 PC(127.0.0.1)에서만** 열립니다.
- 테스트: `./gradlew test`(백엔드 단위), `./gradlew integrationTest`(Testcontainers, Docker 필요), `yarn test`·`yarn lint`(프론트).

## 개인정보 보호
- 엑셀 원본 파일은 **서버로 보내지 않습니다.** 브라우저에서 "가계부" 시트만 읽고, 날짜·금액·내용 같은 행 값만 보냅니다.
- 모든 조회·변경은 현재 사용자의 가계부 범위로 제한하고, 그룹 화면에는 각자 "그룹에 반영"한 내역만 보입니다.
- 로그에는 내역 내용·금액·이메일을 남기지 않습니다.
- 비밀값·실제 데이터·엑셀 파일은 저장소에 두지 않습니다(`.gitignore`). 데모와 문서의 데이터는 모두 가짜입니다.

## 로드맵
1. 로그인(Google) + 허용 목록, 자가 호스팅 배포
2. 예산·정기 항목·메모를 실제 화면으로
3. 그룹 가계부(합류, 분류 연결, 합산 결산)
4. 부채·예적금, 모임 장부

## 라이선스
아직 정하지 않았습니다. 정하기 전까지는 저작권자의 허락 없이 사용·배포할 수 없습니다(All rights reserved).
