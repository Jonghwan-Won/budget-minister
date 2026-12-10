-- 가계부장관 — PostgreSQL 18 스키마 초안 (v0.4, 2026-12-10)
-- 설명: 03_데이터모델_ERD.md
-- 백엔드: Spring Boot(Java) + JPA(단순 CRUD) + MyBatis(집계·대량 처리). 이 파일이 Flyway V1__init.sql의 원본.
-- 인증: Spring Security OAuth2(Google) + Spring Session JDBC (07_시스템아키텍처.md 4절)
--   Spring Session 테이블(spring_session, spring_session_attributes)은 spring-session-jdbc가 제공하는
--   schema-postgresql.sql을 Flyway V2로 복사해 관리(자동 생성 끔: spring.session.jdbc.initialize-schema=never).
-- PG enum ↔ JPA: Hibernate의 @JdbcTypeCode(SqlTypes.NAMED_ENUM)로 매핑.

create extension if not exists pgcrypto;

create type group_type   as enum ('income','saving','consumption');
create type nature       as enum ('income','saving','fixed','variable');
create type tx_kind      as enum ('income','expense','transfer','hidden');
create type tx_source    as enum ('manual','import','seed');
create type match_type   as enum ('contains','equals','prefix');
create type batch_status as enum ('applied','undone');
create type change_type  as enum ('insert','update');   -- 구성원 간 이체는 내 행만 바꾸므로 pair_update 없음(결정 2026-12-10)

-- ---------- 사용자 (Google 로그인) ----------
create table app_user (
  id             uuid primary key default gen_random_uuid(),
  google_sub     text not null unique,              -- Google ID 토큰의 sub (변하지 않는 식별자)
  email          text not null unique check (email = lower(email)),  -- email_verified=true 만
  name           text,
  picture_url    text,
  last_login_at  timestamptz,
  created_at     timestamptz not null default now()
);
-- 세션은 Spring Session JDBC 테이블(V2 마이그레이션). 세션 속성의 principal 이름 = app_user.id
-- ---------- /사용자 ----------

-- 로그인 허용 목록 (SIGNUP_MODE=allowlist). 가계부와 무관한 전역 목록. 이메일은 소문자로 저장
create table allowed_email (
  email       text primary key check (email = lower(email)),
  note        text,                                   -- 누구인지 메모
  added_by    uuid references app_user(id),
  created_at  timestamptz not null default now()
);

-- ---------- 가계부: 개인 / 그룹 (02_도메인_규칙.md 9절, 결정 2026-12-10) ----------
-- 개인 가계부: 사용자당 정확히 1개, 첫 로그인 때 생성. 내역·가져오기·규칙·정기 항목·부채·예적금은 개인 가계부에만.
-- 그룹 가계부: 구성원들의 개인 내역 중 공유된 것(transactions.shared_group_id)을 그룹 분류로 바꿔 합산해 보여 준다.
--              자기 분류 체계·예산·월 목표·월 메모·모아보기만 가진다. 한 사람은 활성 그룹 최대 1개.
create type ledger_type as enum ('personal','group');

create table ledger (
  id                   uuid primary key default gen_random_uuid(),
  type                 ledger_type not null,
  owner_user_id        uuid references app_user(id) on delete cascade,   -- personal만(그룹장은 ledger_member.role)
  name                 text not null check (length(trim(name)) > 0),
  monthly_saving_goal  bigint not null default 2500000 check (monthly_saving_goal >= 0),
  recurring_tolerance_pct  smallint not null default 5 check (recurring_tolerance_pct between 0 and 100),  -- 정기 항목 '금액 다름' 기준(personal)
  recurring_tolerance_won  bigint   not null default 1000 check (recurring_tolerance_won >= 0),
  closed_at            timestamptz,                                      -- group만: 활성 구성원이 1명 남아 닫힘(읽기 전용 보관)
  created_by           uuid references app_user(id),
  created_at           timestamptz not null default now(),
  unique (id, type),                                                     -- 다른 테이블이 (id, type)으로 종류를 강제
  check ((type = 'personal') = (owner_user_id is not null)),
  check (type = 'group' or closed_at is null)
);
create unique index ux_ledger_personal_owner on ledger (owner_user_id) where type = 'personal';

-- 그룹 구성원. 같은 그룹·같은 사용자는 행 1개(다시 들어오면 left_at을 비운다)
create type member_role        as enum ('owner','member');
create type member_left_reason as enum ('self','removed','closed');   -- 나감 / 그룹장이 내보냄 / 그룹이 닫힘

create table ledger_member (
  id                uuid primary key default gen_random_uuid(),
  group_ledger_id   uuid not null,
  ledger_type       ledger_type not null default 'group' check (ledger_type = 'group'),
  user_id           uuid not null references app_user(id),
  display_name      text not null check (length(trim(display_name)) > 0),  -- 호칭. 기본 = Google 이름
  color             text,
  sort_order        smallint not null default 0,
  role              member_role not null default 'member',
  share_by_default  boolean not null default true,     -- 새 내역 '그룹에 반영' 체크 기본값(본인 설정)
  included          boolean not null default true,     -- 그룹 합산 포함(그룹장 설정, 모두에게 적용). 화면 사람 필터는 별도
  joined_at         timestamptz not null default now(),
  left_at           timestamptz,                       -- 나가도 행·내역은 그대로(지난 결산 보존)
  left_reason       member_left_reason,
  foreign key (group_ledger_id, ledger_type) references ledger (id, type) on delete cascade,
  unique (group_ledger_id, user_id),
  check ((left_at is null) = (left_reason is null))
);
-- 한 사용자는 활성 그룹 1개 / 호칭은 활성 구성원 사이에서 유일
create unique index ux_member_active_user on ledger_member (user_id) where left_at is null;
create unique index ux_member_active_name on ledger_member (group_ledger_id, display_name) where left_at is null;

-- 그룹 초대. 받은 사람이 로그인하면 [합류]/[거절]. 허용 목록에 있는 이메일만
create type invite_status as enum ('pending','accepted','declined','canceled');

create table group_invite (
  id               uuid primary key default gen_random_uuid(),
  group_ledger_id  uuid not null,
  ledger_type      ledger_type not null default 'group' check (ledger_type = 'group'),
  email            text not null check (email = lower(email)),
  display_name     text,                                 -- 초대한 사람이 적은 호칭(합류 때 기본값)
  status           invite_status not null default 'pending',
  invited_by       uuid references app_user(id),
  created_at       timestamptz not null default now(),
  responded_at     timestamptz,
  foreign key (group_ledger_id, ledger_type) references ledger (id, type) on delete cascade
);
create unique index ux_invite_pending on group_invite (group_ledger_id, email) where status = 'pending';

-- 분류 체계: 개인 가계부·그룹 가계부가 각자 가진다
create table category_group (
  id            uuid primary key default gen_random_uuid(),
  ledger_id     uuid not null references ledger(id) on delete cascade,
  name          text not null check (length(trim(name)) > 0),
  type          group_type not null,
  is_protected  boolean not null default false,
  sort_order    int not null default 0,
  unique (ledger_id, name)
);

create table category (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references category_group(id) on delete restrict,
  name        text not null check (length(trim(name)) > 0),
  nature      nature not null,
  sort_order  int not null default 0,
  unique (group_id, name)
);

-- 분류 연결: 구성원의 개인 소분류 → 그룹 소분류 (02_도메인_규칙.md 9.6)
-- 연결 없는 개인 소분류의 공유 내역은 그룹 화면에서 '미분류'. 두 소분류가 각각 그 구성원의 개인 가계부·그 그룹 소속인지는 서비스에서 검증
create table category_map (
  member_id             uuid not null references ledger_member(id) on delete cascade,
  personal_category_id  uuid not null references category(id) on delete cascade,
  group_category_id     uuid not null references category(id) on delete cascade,
  updated_by            uuid references app_user(id),
  updated_at            timestamptz not null default now(),
  primary key (member_id, personal_category_id)
);
create index ix_category_map_group on category_map (group_category_id);

-- 예산: 기본 예산 이력 + 특정 달 예산 (02_도메인_규칙.md 8절)
create table budget_version (
  id               uuid primary key default gen_random_uuid(),
  group_id         uuid not null references category_group(id) on delete cascade,
  effective_month  char(7) check (effective_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),  -- null = 처음부터
  amount           bigint not null check (amount >= 0),
  updated_by       uuid references app_user(id),
  updated_at       timestamptz not null default now()
);
create unique index ux_budget_version on budget_version (group_id, coalesce(effective_month, ''));

create table budget_override (
  group_id    uuid not null references category_group(id) on delete cascade,
  year_month  char(7) not null check (year_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  amount      bigint not null check (amount >= 0),
  updated_by  uuid references app_user(id),
  updated_at  timestamptz not null default now(),
  primary key (group_id, year_month)
);

-- 정기 항목: 고정지출 출금 확인 (02_도메인_규칙.md 7절)
create type recurring_cycle as enum ('monthly','every_n_months','yearly');

create table recurring_item (
  id               uuid primary key default gen_random_uuid(),
  ledger_id        uuid not null,                                    -- 개인 가계부만
  ledger_type      ledger_type not null default 'personal' check (ledger_type = 'personal'),
  is_shared        boolean not null default true,                    -- 그룹 월간 화면 출금 확인에 보일지
  name             text not null check (length(trim(name)) > 0),
  category_id      uuid not null references category(id) on delete restrict,
  nature           nature not null check (nature in ('fixed','saving')),
  expected_amount  bigint not null check (expected_amount > 0),
  cycle            recurring_cycle not null default 'monthly',
  cycle_months     smallint check (cycle_months between 2 and 12),   -- every_n_months일 때
  cycle_month      smallint check (cycle_month between 1 and 12),    -- yearly일 때
  day_of_month     smallint not null check (day_of_month between 1 and 31),
  keywords         text[] not null check (cardinality(keywords) >= 1),
  payment_method   text,                                             -- null = 무관
  start_month      char(7) not null check (start_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  end_month        char(7) check (end_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  total_installments smallint check (total_installments > 0),        -- 할부 회차 표시용
  is_active        boolean not null default true,
  sort_order       int not null default 0,
  memo             text,
  created_by       uuid references app_user(id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (cycle <> 'every_n_months' or cycle_months is not null),
  check (cycle <> 'yearly' or cycle_month is not null),
  check (end_month is null or end_month >= start_month),
  foreign key (ledger_id, ledger_type) references ledger (id, type) on delete cascade
);
create index ix_recurring_ledger on recurring_item (ledger_id) where is_active;

-- 수동 지정(자동 매칭보다 우선): 이 달은 이 내역으로 연결 / 이 달은 건너뜀
create type recurring_check_status as enum ('linked','skipped');
create table recurring_check (
  item_id         uuid not null references recurring_item(id) on delete cascade,
  year_month      char(7) not null,
  status          recurring_check_status not null,
  transaction_id  uuid,                                  -- linked일 때 (FK는 transactions 생성 후 추가)
  updated_by      uuid references app_user(id),
  updated_at      timestamptz not null default now(),
  primary key (item_id, year_month),
  check ((status = 'linked') = (transaction_id is not null))
);

create table import_batch (
  id             uuid primary key default gen_random_uuid(),
  ledger_id      uuid not null,                                     -- 개인 가계부만(내 파일만 가져온다)
  ledger_type    ledger_type not null default 'personal' check (ledger_type = 'personal'),
  file_name      text not null,
  is_demo        boolean not null default false,
  imported_by    uuid references app_user(id),
  imported_at    timestamptz not null default now(),
  added_count    int not null default 0,
  hidden_count   int not null default 0,
  updated_count  int not null default 0,
  skipped_count  int not null default 0,
  status         batch_status not null default 'applied',
  undone_at      timestamptz,
  undone_by      uuid references app_user(id),
  foreign key (ledger_id, ledger_type) references ledger (id, type) on delete cascade
);

-- 'transaction'은 SQL 키워드라 테이블명은 복수형 사용
-- 내역은 주인의 개인 가계부에 1건만 있다. 그룹에는 shared_group_id로 공유(복사본 없음)
create table transactions (
  id               uuid primary key default gen_random_uuid(),
  ledger_id        uuid not null,                   -- 주인의 개인 가계부
  ledger_type      ledger_type not null default 'personal' check (ledger_type = 'personal'),
  shared_group_id  uuid,                            -- 공유한 그룹. null = 개인만 (화면은 '그룹에 반영' 체크박스)
  shared_group_type ledger_type not null default 'group' check (shared_group_type = 'group'),
  tx_date          date not null,
  tx_time          time not null default '00:00:00',
  kind             tx_kind not null,
  nature           nature,
  category_id      uuid references category(id) on delete restrict,
  exclude_reason   text,                            -- 이체·숨김 사유 (예: '구성원 간 이체', '예적금 만기')
  description      text not null default '',
  amount           bigint not null,                 -- 원 단위. 환불은 음수
  discount         bigint not null default 0,
  payment_method   text not null default '현금',
  memo             text,
  source           tx_source not null default 'manual',
  import_batch_id  uuid references import_batch(id) on delete set null,
  paired_tx_id     uuid references transactions(id) on delete set null,
  bk_type          text,
  bk_category      text,
  bk_raw_amount    bigint,
  created_by       uuid references app_user(id),
  created_at       timestamptz not null default now(),
  updated_by       uuid references app_user(id),
  updated_at       timestamptz not null default now(),
  constraint chk_classified check (
    (kind in ('income','expense') and category_id is not null and nature is not null and exclude_reason is null)
    or
    (kind in ('transfer','hidden') and category_id is null and nature is null and exclude_reason is not null)
  ),
  constraint chk_income_nature check (kind <> 'income' or nature = 'income'),
  constraint chk_hidden_not_shared check (kind <> 'hidden' or shared_group_id is null),
  foreign key (ledger_id, ledger_type) references ledger (id, type) on delete cascade,
  foreign key (shared_group_id, shared_group_type) references ledger (id, type) on delete set null (shared_group_id)
);

create index ix_tx_ledger_date   on transactions (ledger_id, tx_date);
create index ix_tx_category      on transactions (ledger_id, category_id);
create index ix_tx_shared_date   on transactions (shared_group_id, tx_date) where shared_group_id is not null;
create index ix_tx_import_dedupe on transactions (ledger_id, tx_date, tx_time, bk_raw_amount, payment_method)
  where bk_type is not null;

alter table recurring_check
  add constraint fk_recurring_check_tx foreign key (transaction_id) references transactions(id) on delete cascade;
create unique index ux_recurring_check_tx on recurring_check (transaction_id) where transaction_id is not null;

create table import_batch_change (
  id              bigserial primary key,
  batch_id        uuid not null references import_batch(id) on delete cascade,
  transaction_id  uuid not null references transactions(id) on delete cascade,
  change_type     change_type not null,
  before          jsonb                                  -- insert면 null
);
create index ix_ibc_batch on import_batch_change (batch_id);

-- 분류 규칙: 개인 가계부만(가져오기 분류용)
create table classification_rule (
  id            uuid primary key default gen_random_uuid(),
  ledger_id     uuid not null,
  ledger_type   ledger_type not null default 'personal' check (ledger_type = 'personal'),
  keyword       text not null check (length(keyword) > 0),
  match_type    match_type not null default 'contains',
  category_id   uuid not null references category(id) on delete cascade,
  nature        nature,                                  -- 기본 규칙은 null(소분류 구분 따름)
  is_default    boolean not null default false,
  priority      int not null,                            -- 오름차순 적용
  created_by    uuid references app_user(id),
  created_at    timestamptz not null default now(),
  foreign key (ledger_id, ledger_type) references ledger (id, type) on delete cascade
);
create unique index ux_rule_user_keyword on classification_rule (ledger_id, keyword) where not is_default;
create index ix_rule_priority on classification_rule (ledger_id, priority);

-- 월 메모·모아보기: 개인·그룹 각자
create table monthly_memo (
  ledger_id     uuid not null references ledger(id) on delete cascade,
  year_month    char(7) not null check (year_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  content       text not null default '',
  updated_by    uuid references app_user(id),
  updated_at    timestamptz not null default now(),
  primary key (ledger_id, year_month)
);

create table saved_view (
  id             uuid primary key default gen_random_uuid(),
  ledger_id      uuid not null references ledger(id) on delete cascade,
  name           text not null,
  nature_filter  nature,
  sort_order     int not null default 0
);

create table saved_view_filter (
  view_id      uuid not null references saved_view(id) on delete cascade,
  group_id     uuid not null references category_group(id) on delete cascade,
  category_id  uuid references category(id) on delete cascade,  -- null = 대분류 전체
  unique (view_id, group_id, category_id)
);

-- 개인 가계부 월별 집계 (연간·월간 화면 공용)
create view v_monthly_summary as
   SELECT A.ledger_id
        , TO_CHAR(A.tx_date, 'YYYY-MM')                         AS year_month
        , SUM(A.amount) FILTER (WHERE A.kind   = 'income')      AS income
        , SUM(A.amount) FILTER (WHERE A.nature = 'saving')      AS saving
        , SUM(A.amount) FILTER (WHERE A.nature = 'fixed')       AS fixed
        , SUM(A.amount) FILTER (WHERE A.nature = 'variable')    AS variable
        , COUNT(*)                                              AS tx_count
     FROM TRANSACTIONS A
    WHERE 1=1
      AND A.kind <> 'hidden'
    GROUP
       BY A.ledger_id
        , TO_CHAR(A.tx_date, 'YYYY-MM');

-- 그룹 가계부에 보이는 내역 (02_도메인_규칙.md 9.5)
-- 공유된 내역 + 주인 구성원(나간 사람 포함) + 그룹 소분류(연결 없으면 null = '미분류').
-- included(그룹장 설정)·사람 필터는 이 뷰를 쓰는 쿼리에서 거른다.
create view v_group_transactions as
   SELECT A.shared_group_id                                    AS group_ledger_id
        , C.id                                                 AS member_id
        , C.display_name                                       AS member_name
        , C.left_at                                            AS member_left_at
        , C.included
        , A.id                                                 AS transaction_id
        , A.tx_date
        , A.tx_time
        , A.kind
        , A.nature
        , A.category_id                                        AS personal_category_id
        , D.group_category_id
        , A.exclude_reason
        , A.description
        , A.amount
        , A.discount
        , A.payment_method
        , A.memo
     FROM TRANSACTIONS  A
     JOIN LEDGER        B
       ON B.id = A.ledger_id
     JOIN LEDGER_MEMBER C
       ON C.group_ledger_id = A.shared_group_id
      AND C.user_id         = B.owner_user_id
LEFT JOIN CATEGORY_MAP  D
       ON D.member_id            = C.id
      AND D.personal_category_id = A.category_id
    WHERE 1=1
      AND A.shared_group_id IS NOT NULL
      AND A.kind <> 'hidden';

-- =====================================================================
-- 2차 확장 (결정 2026-12-10). 구현 마일스톤에 맞춰 별도 Flyway 버전으로 나눈다:
--   M5 부채·예적금 → V3, M6 그룹 알림 → V4, M7 모임 장부 → V5
--   (그룹 가계부의 테이블·컬럼 자체는 위 V1에 있다. 만들기·초대·공유·그룹 화면은 1차)
-- =====================================================================

-- ---------- M6: 그룹 알림 (02_도메인_규칙.md 9.8) ----------
create type ledger_event_type as enum ('member_joined','member_left','member_removed','member_unshared','owner_changed','group_closed');

create table ledger_event (
  id               uuid primary key default gen_random_uuid(),
  group_ledger_id  uuid not null references ledger(id) on delete cascade,
  type             ledger_event_type not null,
  member_id        uuid references ledger_member(id),     -- 대상 구성원(나간 사람 등)
  count            int,                                   -- member_unshared: 공유 해제한 내역 수
  created_by       uuid references app_user(id),
  created_at       timestamptz not null default now()
);
create index ix_ledger_event on ledger_event (group_ledger_id, created_at);

-- 사용자별 확인 기록. 이벤트 시점 활성 구성원(+ member_removed의 대상 본인) 중 ack 없는 사람에게만 알림
create table ledger_event_ack (
  event_id   uuid not null references ledger_event(id) on delete cascade,
  user_id    uuid not null references app_user(id) on delete cascade,
  acked_at   timestamptz not null default now(),
  primary key (event_id, user_id)
);

-- ---------- M5: 부채 (02_도메인_규칙.md 10절) ----------
create type liability_kind   as enum ('loan','company_loan','installment','rental','other');
create type repayment_type   as enum ('equal_payment','equal_principal','bullet','fixed');
create type repay_mode       as enum ('recurring','assume','manual');
create type liability_payment_kind as enum ('extra','adjust');

create table liability (
  id                 uuid primary key default gen_random_uuid(),
  ledger_id          uuid not null,                         -- 개인 가계부만
  ledger_type        ledger_type not null default 'personal' check (ledger_type = 'personal'),
  is_shared          boolean not null default true,         -- 그룹 화면 부채 요약에 보일지
  kind               liability_kind not null,
  name               text not null check (length(trim(name)) > 0),
  lender             text,                                  -- 금융사·회사·렌탈사
  principal          bigint check (principal > 0),          -- 처음 원금(렌탈은 null)
  rate_bp            int not null default 0 check (rate_bp between 0 and 10000),  -- 시작 금리, 변경은 liability_rate_change
  repayment          repayment_type not null,
  start_date         date not null,
  maturity_date      date,
  total_installments smallint check (total_installments > 0),
  pay_day            smallint not null check (pay_day between 1 and 31),
  fixed_payment      bigint check (fixed_payment > 0),       -- repayment = fixed일 때 월 상환액
  as_of_month        char(7) not null check (as_of_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  opening_principal  bigint not null check (opening_principal >= 0),  -- as_of_month 상환 후 남은 원금(할부·렌탈은 남은 총액)
  repay_mode         repay_mode not null default 'recurring',
  recurring_item_id  uuid references recurring_item(id) on delete set null,
  closed_at          date,                                  -- 완납·해지
  memo               text,
  created_by         uuid references app_user(id),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  check (maturity_date is not null or total_installments is not null),
  check (repayment <> 'fixed' or fixed_payment is not null),
  check (repay_mode <> 'recurring' or recurring_item_id is not null),
  foreign key (ledger_id, ledger_type) references ledger (id, type) on delete cascade
);
create index ix_liability_ledger on liability (ledger_id) where closed_at is null;

create table liability_rate_change (
  liability_id     uuid not null references liability(id) on delete cascade,
  effective_month  char(7) not null check (effective_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  rate_bp          int not null check (rate_bp between 0 and 10000),
  primary key (liability_id, effective_month)
);

-- 수동 기록만 저장. 정기 항목·간주 상환은 조회 때 계산
create table liability_payment (
  id            uuid primary key default gen_random_uuid(),
  liability_id  uuid not null references liability(id) on delete cascade,
  paid_on       date not null,
  kind          liability_payment_kind not null,
  amount        bigint not null check (amount >= 0),     -- extra: 원금 상환액 / adjust: 그 날짜 기준 남은 원금
  memo          text,
  created_by    uuid references app_user(id),
  created_at    timestamptz not null default now()
);
create index ix_liability_payment on liability_payment (liability_id, paid_on);

-- ---------- M5: 예적금 (02_도메인_규칙.md 11절) ----------
create type savings_kind   as enum ('deposit','installment_savings','housing_subscription','other');
create type interest_type  as enum ('simple','monthly_compound');
create type tax_type       as enum ('general','preferential','tax_free');
create type savings_status as enum ('active','matured','closed');

create table savings_product (
  id                 uuid primary key default gen_random_uuid(),
  ledger_id          uuid not null,                         -- 개인 가계부만
  ledger_type        ledger_type not null default 'personal' check (ledger_type = 'personal'),
  is_shared          boolean not null default true,         -- 그룹 화면 예적금 요약에 보일지
  kind               savings_kind not null,
  name               text not null check (length(trim(name)) > 0),
  bank               text,
  start_date         date not null,
  maturity_date      date,                                  -- 청약은 null 가능
  rate_bp            int not null default 0 check (rate_bp between 0 and 10000),
  interest           interest_type not null default 'simple',
  tax                tax_type not null default 'general',
  principal          bigint check (principal > 0),          -- 예금 원금
  monthly_amount     bigint check (monthly_amount > 0),     -- 적금·청약 월 납입액
  as_of_month        char(7) check (as_of_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  opening_paid       bigint not null default 0 check (opening_paid >= 0),
  recurring_item_id  uuid references recurring_item(id) on delete set null,
  auto_renew         boolean not null default false,
  status             savings_status not null default 'active',
  closed_on          date,
  received_amount    bigint check (received_amount >= 0),  -- 만기·해지 실제 수령액
  memo               text,
  created_by         uuid references app_user(id),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  check (kind = 'housing_subscription' or kind = 'other' or maturity_date is not null),
  check (kind <> 'deposit' or principal is not null),
  check (kind <> 'installment_savings' or monthly_amount is not null),
  check (maturity_date is null or maturity_date > start_date),
  check ((status = 'active') = (closed_on is null)),
  foreign key (ledger_id, ledger_type) references ledger (id, type) on delete cascade
);
create index ix_savings_ledger on savings_product (ledger_id) where status = 'active';

-- 수동 납입 기록(정기 항목 매칭분은 계산)
create table savings_deposit (
  id           uuid primary key default gen_random_uuid(),
  savings_id   uuid not null references savings_product(id) on delete cascade,
  paid_on      date not null,
  amount       bigint not null check (amount > 0),
  memo         text,
  created_by   uuid references app_user(id),
  created_at   timestamptz not null default now()
);

-- ---------- M7: 모임 장부 (02_도메인_규칙.md 12절) ----------
create type club_role       as enum ('owner','treasurer','member');
create type club_entry_kind as enum ('dues','income','expense','interest');

create table club (
  id               uuid primary key default gen_random_uuid(),
  name             text not null check (length(trim(name)) > 0),
  start_month      char(7) not null check (start_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  opening_balance  bigint not null default 0,
  dues_amount      bigint not null default 0 check (dues_amount >= 0),   -- 0 = 회비 없음
  dues_cycle       recurring_cycle not null default 'monthly',
  dues_cycle_months smallint check (dues_cycle_months between 2 and 12),
  dues_cycle_month  smallint check (dues_cycle_month between 1 and 12),
  dues_day         smallint not null default 1 check (dues_day between 1 and 31),
  dissolved_at     timestamptz,                                         -- 해산(읽기 전용)
  created_by       uuid references app_user(id),
  created_at       timestamptz not null default now()
);

create table club_member (
  id            uuid primary key default gen_random_uuid(),
  club_id       uuid not null references club(id) on delete cascade,
  user_id       uuid references app_user(id),          -- 없어도 됨(이름만 있는 모임원)
  email         text check (email = lower(email)),    -- 초대 이메일, 첫 로그인 때 user_id 연결
  name          text not null check (length(trim(name)) > 0),
  role          club_role not null default 'member',
  joined_month  char(7) not null check (joined_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  left_month    char(7) check (left_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  sort_order    smallint not null default 0
);
create unique index ux_club_member_name on club_member (club_id, name);
create unique index ux_club_member_user on club_member (club_id, user_id) where user_id is not null;

create table club_entry (
  id             uuid primary key default gen_random_uuid(),
  club_id        uuid not null references club(id) on delete cascade,
  entry_date     date not null,
  kind           club_entry_kind not null,
  description    text not null default '',
  amount         bigint not null check (amount > 0),
  payer_id       uuid references club_member(id),      -- dues일 때 낸 사람
  for_month      char(7) check (for_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),  -- dues 해당 월
  memo           text,
  created_by     uuid references app_user(id),
  created_at     timestamptz not null default now(),
  updated_by     uuid references app_user(id),
  updated_at     timestamptz not null default now(),
  check ((kind = 'dues') = (payer_id is not null and for_month is not null))
);
create index ix_club_entry on club_entry (club_id, entry_date);
create index ix_club_dues  on club_entry (club_id, payer_id, for_month) where kind = 'dues';

-- 첨부(영수증·이체 화면). 파일은 NAS 볼륨, DB엔 메타만 (NFR-17)
create table club_attachment (
  id            uuid primary key default gen_random_uuid(),
  entry_id      uuid not null references club_entry(id) on delete cascade,
  storage_key   text not null unique,                  -- attachments/ 아래 상대 경로(추측 불가한 uuid 이름)
  content_type  text not null check (content_type in ('image/jpeg','image/png','image/webp','image/heic','application/pdf')),
  size_bytes    int not null check (size_bytes between 1 and 10485760),
  original_name text,
  created_by    uuid references app_user(id),
  created_at    timestamptz not null default now()
);
