-- 테이블·컬럼·뷰 주석 (DB 도구에서 바로 보이게). 설명의 원본은 budget-minister-docs 03_데이터모델_ERD.md·02_도메인_규칙.md
-- 스키마 자체는 바꾸지 않는다. 컬럼이 추가·변경되면 그 마이그레이션에서 주석도 같이 단다.

-- ---------------------------------------------------------------- 사용자·허용 목록
COMMENT ON TABLE  APP_USER                    IS '사용자(회원). Google 로그인으로 생성. 세션의 principal 이름 = id';
COMMENT ON COLUMN APP_USER.id                 IS '사용자 id';
COMMENT ON COLUMN APP_USER.google_sub         IS 'Google ID 토큰의 sub(변하지 않는 Google 계정 식별자). 로그인 전 로컬 모드 사용자는 local-dev';
COMMENT ON COLUMN APP_USER.email              IS '이메일(소문자, email_verified=true인 것만). 허용 목록·초대와 맞춰 본다';
COMMENT ON COLUMN APP_USER.name               IS '표시 이름(Google 프로필 이름). 그룹 호칭의 기본값';
COMMENT ON COLUMN APP_USER.picture_url        IS '프로필 사진 주소';
COMMENT ON COLUMN APP_USER.last_login_at      IS '마지막 로그인 시각';
COMMENT ON COLUMN APP_USER.created_at         IS '가입(첫 로그인) 시각';

COMMENT ON TABLE  ALLOWED_EMAIL               IS '로그인 허용 목록(초대제). 여기 있는 이메일만 로그인할 수 있다. 가계부와 무관한 전역 목록';
COMMENT ON COLUMN ALLOWED_EMAIL.email         IS '허용할 이메일(소문자)';
COMMENT ON COLUMN ALLOWED_EMAIL.note          IS '누구인지 메모';
COMMENT ON COLUMN ALLOWED_EMAIL.added_by      IS '추가한 사용자';
COMMENT ON COLUMN ALLOWED_EMAIL.created_at    IS '추가 시각';

-- ---------------------------------------------------------------- 가계부·그룹
COMMENT ON TABLE  LEDGER                          IS '가계부. personal = 사용자당 1개(내역·가져오기·규칙은 여기만), group = 구성원이 공유한 내역을 합산해 보는 그룹';
COMMENT ON COLUMN LEDGER.id                       IS '가계부 id';
COMMENT ON COLUMN LEDGER.type                     IS '종류: personal(개인) / group(그룹)';
COMMENT ON COLUMN LEDGER.owner_user_id            IS '개인 가계부 주인. 그룹은 null(그룹장은 ledger_member.role)';
COMMENT ON COLUMN LEDGER.name                     IS '가계부 이름(예: 내 가계부, 우리집)';
COMMENT ON COLUMN LEDGER.monthly_saving_goal      IS '월 목표 저축액(원)';
COMMENT ON COLUMN LEDGER.recurring_tolerance_pct  IS '정기 항목 금액 허용 오차(%) — 넘으면 "금액 다름"';
COMMENT ON COLUMN LEDGER.recurring_tolerance_won  IS '정기 항목 금액 허용 오차(원) — %와 둘 중 큰 쪽 적용';
COMMENT ON COLUMN LEDGER.closed_at                IS '그룹이 닫힌 시각(활성 구성원 1명 남음 → 읽기 전용 보관). 개인은 항상 null';
COMMENT ON COLUMN LEDGER.created_by               IS '만든 사용자';
COMMENT ON COLUMN LEDGER.created_at               IS '만든 시각';

COMMENT ON TABLE  LEDGER_MEMBER                   IS '그룹 구성원. 같은 그룹·같은 사용자는 행 1개(다시 들어오면 left_at을 비운다)';
COMMENT ON COLUMN LEDGER_MEMBER.id                IS '구성원 id';
COMMENT ON COLUMN LEDGER_MEMBER.group_ledger_id   IS '그룹 가계부';
COMMENT ON COLUMN LEDGER_MEMBER.ledger_type       IS '항상 group(외래 키로 그룹 가계부만 가리키게 강제)';
COMMENT ON COLUMN LEDGER_MEMBER.user_id           IS '사용자';
COMMENT ON COLUMN LEDGER_MEMBER.display_name      IS '호칭(그룹 안 활성 구성원 사이에서 유일). 기본 = 사용자 이름';
COMMENT ON COLUMN LEDGER_MEMBER.color             IS '화면 표시 색';
COMMENT ON COLUMN LEDGER_MEMBER.sort_order        IS '표시 순서';
COMMENT ON COLUMN LEDGER_MEMBER.role              IS '역할: owner(그룹장) / member';
COMMENT ON COLUMN LEDGER_MEMBER.share_by_default  IS '새 내역 "그룹에 반영" 체크 기본값(본인 설정)';
COMMENT ON COLUMN LEDGER_MEMBER.included          IS '그룹 합산에 포함할지(그룹장 설정, 모두에게 적용)';
COMMENT ON COLUMN LEDGER_MEMBER.joined_at         IS '합류 시각';
COMMENT ON COLUMN LEDGER_MEMBER.left_at           IS '나간 시각. null = 활성. 나가도 행·내역은 남는다(지난 결산 보존)';
COMMENT ON COLUMN LEDGER_MEMBER.left_reason       IS '나간 이유: self(본인) / removed(그룹장이 내보냄) / closed(그룹 닫힘)';

COMMENT ON TABLE  GROUP_INVITE                    IS '그룹 초대. 받은 사람이 로그인하면 합류/거절. 허용 목록에 있는 이메일만';
COMMENT ON COLUMN GROUP_INVITE.id                 IS '초대 id';
COMMENT ON COLUMN GROUP_INVITE.group_ledger_id    IS '초대한 그룹';
COMMENT ON COLUMN GROUP_INVITE.ledger_type        IS '항상 group';
COMMENT ON COLUMN GROUP_INVITE.email              IS '초대받은 이메일(소문자)';
COMMENT ON COLUMN GROUP_INVITE.display_name       IS '초대한 사람이 적은 호칭(합류 때 기본값)';
COMMENT ON COLUMN GROUP_INVITE.status             IS '상태: pending / accepted / declined / canceled';
COMMENT ON COLUMN GROUP_INVITE.invited_by         IS '초대한 사용자';
COMMENT ON COLUMN GROUP_INVITE.created_at         IS '초대 시각';
COMMENT ON COLUMN GROUP_INVITE.responded_at       IS '합류·거절·취소 시각';

-- ---------------------------------------------------------------- 분류 체계
COMMENT ON TABLE  CATEGORY_GROUP                  IS '대분류. 개인·그룹 가계부가 각자 가진다(예: 식비, 주거비)';
COMMENT ON COLUMN CATEGORY_GROUP.id               IS '대분류 id';
COMMENT ON COLUMN CATEGORY_GROUP.ledger_id        IS '가계부';
COMMENT ON COLUMN CATEGORY_GROUP.name             IS '대분류 이름(가계부 안에서 유일)';
COMMENT ON COLUMN CATEGORY_GROUP.type             IS '종류: income(수입) / saving(저축성) / consumption(소비성)';
COMMENT ON COLUMN CATEGORY_GROUP.is_protected     IS '보호 대분류(수입·저축성지출) — 이름 변경·삭제 불가';
COMMENT ON COLUMN CATEGORY_GROUP.sort_order       IS '표시 순서';

COMMENT ON TABLE  CATEGORY                        IS '소분류(예: 식비 › 외식/배달). 내역·규칙·예산은 소분류를 가리킨다';
COMMENT ON COLUMN CATEGORY.id                     IS '소분류 id';
COMMENT ON COLUMN CATEGORY.group_id               IS '대분류';
COMMENT ON COLUMN CATEGORY.name                   IS '소분류 이름(대분류 안에서 유일)';
COMMENT ON COLUMN CATEGORY.nature                 IS '기본 구분: income / saving / fixed(고정) / variable(변동)';
COMMENT ON COLUMN CATEGORY.sort_order             IS '표시 순서';

COMMENT ON TABLE  CATEGORY_MAP                         IS '분류 연결: 구성원의 개인 소분류 → 그룹 소분류. 연결 없는 소분류의 공유 내역은 그룹에서 "미분류"';
COMMENT ON COLUMN CATEGORY_MAP.member_id               IS '그룹 구성원';
COMMENT ON COLUMN CATEGORY_MAP.personal_category_id    IS '그 구성원의 개인 소분류';
COMMENT ON COLUMN CATEGORY_MAP.group_category_id       IS '연결할 그룹 소분류';
COMMENT ON COLUMN CATEGORY_MAP.updated_by              IS '마지막으로 바꾼 사용자';
COMMENT ON COLUMN CATEGORY_MAP.updated_at              IS '마지막 변경 시각';

-- ---------------------------------------------------------------- 예산
COMMENT ON TABLE  BUDGET_VERSION                  IS '대분류 기본 예산 이력. 적용 시작 달부터 다음 이력 전까지 적용';
COMMENT ON COLUMN BUDGET_VERSION.id               IS '예산 이력 id';
COMMENT ON COLUMN BUDGET_VERSION.group_id         IS '대분류';
COMMENT ON COLUMN BUDGET_VERSION.effective_month  IS '적용 시작 달(YYYY-MM). null = 처음부터';
COMMENT ON COLUMN BUDGET_VERSION.amount           IS '월 예산(원)';
COMMENT ON COLUMN BUDGET_VERSION.updated_by       IS '마지막으로 바꾼 사용자';
COMMENT ON COLUMN BUDGET_VERSION.updated_at       IS '마지막 변경 시각';

COMMENT ON TABLE  BUDGET_OVERRIDE                 IS '특정 달에만 쓰는 예산(기본 예산보다 우선)';
COMMENT ON COLUMN BUDGET_OVERRIDE.group_id        IS '대분류';
COMMENT ON COLUMN BUDGET_OVERRIDE.year_month      IS '대상 달(YYYY-MM)';
COMMENT ON COLUMN BUDGET_OVERRIDE.amount          IS '그 달 예산(원)';
COMMENT ON COLUMN BUDGET_OVERRIDE.updated_by      IS '마지막으로 바꾼 사용자';
COMMENT ON COLUMN BUDGET_OVERRIDE.updated_at      IS '마지막 변경 시각';

-- ---------------------------------------------------------------- 정기 항목
COMMENT ON TABLE  RECURRING_ITEM                     IS '정기 항목(고정지출·저축 출금 확인). 키워드로 그 달 내역과 자동 매칭. 개인 가계부만';
COMMENT ON COLUMN RECURRING_ITEM.id                  IS '정기 항목 id';
COMMENT ON COLUMN RECURRING_ITEM.ledger_id           IS '개인 가계부';
COMMENT ON COLUMN RECURRING_ITEM.ledger_type         IS '항상 personal';
COMMENT ON COLUMN RECURRING_ITEM.is_shared           IS '그룹 월간 화면 출금 확인에 보일지';
COMMENT ON COLUMN RECURRING_ITEM.name                IS '이름(예: 관리비, 주택청약)';
COMMENT ON COLUMN RECURRING_ITEM.category_id         IS '소분류';
COMMENT ON COLUMN RECURRING_ITEM.nature              IS '구분: fixed / saving';
COMMENT ON COLUMN RECURRING_ITEM.expected_amount     IS '예상 금액(원)';
COMMENT ON COLUMN RECURRING_ITEM.cycle               IS '주기: monthly / every_n_months / yearly';
COMMENT ON COLUMN RECURRING_ITEM.cycle_months        IS 'every_n_months일 때 몇 달마다(2~12)';
COMMENT ON COLUMN RECURRING_ITEM.cycle_month         IS 'yearly일 때 몇 월(1~12)';
COMMENT ON COLUMN RECURRING_ITEM.day_of_month        IS '예정일(1~31, 말일보다 크면 그 달 말일)';
COMMENT ON COLUMN RECURRING_ITEM.keywords            IS '내역 내용과 맞춰 볼 키워드 목록';
COMMENT ON COLUMN RECURRING_ITEM.payment_method      IS '결제수단 조건. null = 무관';
COMMENT ON COLUMN RECURRING_ITEM.start_month         IS '시작 달(YYYY-MM)';
COMMENT ON COLUMN RECURRING_ITEM.end_month           IS '끝 달(YYYY-MM). null = 계속';
COMMENT ON COLUMN RECURRING_ITEM.total_installments  IS '할부 총 회차(표시용)';
COMMENT ON COLUMN RECURRING_ITEM.is_active           IS '사용 중인지';
COMMENT ON COLUMN RECURRING_ITEM.sort_order          IS '표시 순서';
COMMENT ON COLUMN RECURRING_ITEM.memo                IS '메모';
COMMENT ON COLUMN RECURRING_ITEM.created_by          IS '만든 사용자';
COMMENT ON COLUMN RECURRING_ITEM.created_at          IS '만든 시각';
COMMENT ON COLUMN RECURRING_ITEM.updated_at          IS '마지막 변경 시각';

COMMENT ON TABLE  RECURRING_CHECK                    IS '정기 항목 수동 지정(자동 매칭보다 우선): 이 달은 이 내역으로 연결 / 이 달은 건너뜀';
COMMENT ON COLUMN RECURRING_CHECK.item_id            IS '정기 항목';
COMMENT ON COLUMN RECURRING_CHECK.year_month         IS '대상 달(YYYY-MM)';
COMMENT ON COLUMN RECURRING_CHECK.status             IS 'linked(내역 연결) / skipped(건너뜀)';
COMMENT ON COLUMN RECURRING_CHECK.transaction_id     IS 'linked일 때 연결한 내역(한 내역은 한 정기 항목에만)';
COMMENT ON COLUMN RECURRING_CHECK.updated_by         IS '마지막으로 바꾼 사용자';
COMMENT ON COLUMN RECURRING_CHECK.updated_at         IS '마지막 변경 시각';

-- ---------------------------------------------------------------- 엑셀 가져오기
COMMENT ON TABLE  IMPORT_BATCH                    IS '엑셀 가져오기 1회 반영 기록(되돌리기 단위). 미리보기는 저장하지 않고 반영할 때만 생긴다';
COMMENT ON COLUMN IMPORT_BATCH.id                 IS '가져오기 묶음 id';
COMMENT ON COLUMN IMPORT_BATCH.ledger_id          IS '개인 가계부(내 파일은 항상 내 가계부로)';
COMMENT ON COLUMN IMPORT_BATCH.ledger_type        IS '항상 personal';
COMMENT ON COLUMN IMPORT_BATCH.file_name          IS '올린 파일 이름(파일 자체는 서버에 보내지 않음)';
COMMENT ON COLUMN IMPORT_BATCH.is_demo            IS '예시 데이터 가져오기인지';
COMMENT ON COLUMN IMPORT_BATCH.imported_by        IS '반영한 사용자';
COMMENT ON COLUMN IMPORT_BATCH.imported_at        IS '반영 시각';
COMMENT ON COLUMN IMPORT_BATCH.added_count        IS '추가한 내역 수(숨김 제외)';
COMMENT ON COLUMN IMPORT_BATCH.hidden_count       IS '숨김으로 넣은 수(체크 해제·제외 행 — 다음 가져오기 중복 판정용)';
COMMENT ON COLUMN IMPORT_BATCH.updated_count      IS '기존 내역을 고친 수(변경·의심)';
COMMENT ON COLUMN IMPORT_BATCH.skipped_count      IS '중복이라 건너뛴 수';
COMMENT ON COLUMN IMPORT_BATCH.status             IS 'applied(반영됨) / undone(되돌림)';
COMMENT ON COLUMN IMPORT_BATCH.undone_at          IS '되돌린 시각';
COMMENT ON COLUMN IMPORT_BATCH.undone_by          IS '되돌린 사용자';

COMMENT ON TABLE  IMPORT_BATCH_CHANGE                 IS '가져오기 묶음이 넣거나 고친 내역 기록. 되돌리기는 이것을 역순으로 적용';
COMMENT ON COLUMN IMPORT_BATCH_CHANGE.id              IS '기록 순번';
COMMENT ON COLUMN IMPORT_BATCH_CHANGE.batch_id        IS '가져오기 묶음';
COMMENT ON COLUMN IMPORT_BATCH_CHANGE.transaction_id  IS '넣거나 고친 내역';
COMMENT ON COLUMN IMPORT_BATCH_CHANGE.change_type     IS 'insert(새로 넣음) / update(기존 내역 수정)';
COMMENT ON COLUMN IMPORT_BATCH_CHANGE.before          IS 'update 전 값(JSON: 분류·금액·내용·뱅샐 원본). insert면 null';

-- ---------------------------------------------------------------- 내역
COMMENT ON TABLE  TRANSACTIONS                      IS '내역. 주인의 개인 가계부에 1건만 있고 그룹에는 shared_group_id로 공유(복사본 없음). transaction은 SQL 키워드라 복수형';
COMMENT ON COLUMN TRANSACTIONS.id                   IS '내역 id';
COMMENT ON COLUMN TRANSACTIONS.ledger_id            IS '주인의 개인 가계부';
COMMENT ON COLUMN TRANSACTIONS.ledger_type          IS '항상 personal';
COMMENT ON COLUMN TRANSACTIONS.shared_group_id      IS '공유한 그룹. null = 개인만(화면의 "그룹에 반영")';
COMMENT ON COLUMN TRANSACTIONS.shared_group_type    IS '항상 group';
COMMENT ON COLUMN TRANSACTIONS.tx_date              IS '거래 날짜(Asia/Seoul)';
COMMENT ON COLUMN TRANSACTIONS.tx_time              IS '거래 시각(없으면 00:00:00)';
COMMENT ON COLUMN TRANSACTIONS.kind                 IS '종류: income(수입) / expense(지출) / transfer(이체, 합계 제외) / hidden(숨김, 화면·합계 제외)';
COMMENT ON COLUMN TRANSACTIONS.nature               IS '구분: income / saving / fixed / variable. 이체·숨김은 null';
COMMENT ON COLUMN TRANSACTIONS.category_id          IS '소분류. 이체·숨김은 null';
COMMENT ON COLUMN TRANSACTIONS.exclude_reason       IS '이체·숨김 사유(예: 카드대금(이중 집계), 나간 이체, 직접 뺌)';
COMMENT ON COLUMN TRANSACTIONS.description          IS '내용(가맹점·적요)';
COMMENT ON COLUMN TRANSACTIONS.amount               IS '금액(원, 정수). 지출 환불은 음수';
COMMENT ON COLUMN TRANSACTIONS.discount             IS '할인 금액(원)';
COMMENT ON COLUMN TRANSACTIONS.payment_method       IS '결제수단(카드·계좌 이름)';
COMMENT ON COLUMN TRANSACTIONS.memo                 IS '메모';
COMMENT ON COLUMN TRANSACTIONS.source               IS '만든 경로: manual(직접 입력) / import(엑셀) / seed(예시)';
COMMENT ON COLUMN TRANSACTIONS.import_batch_id      IS '넣은 가져오기 묶음(엑셀일 때)';
COMMENT ON COLUMN TRANSACTIONS.paired_tx_id         IS '구성원 간 이체의 상대 내역';
COMMENT ON COLUMN TRANSACTIONS.bk_type              IS '뱅크샐러드 원본 타입(지출/수입/이체). 중복 판정 키';
COMMENT ON COLUMN TRANSACTIONS.bk_category          IS '뱅크샐러드 원본 대분류. 바뀌면 다음 가져오기에서 "변경"';
COMMENT ON COLUMN TRANSACTIONS.bk_raw_amount        IS '뱅크샐러드 원본 금액(부호 유지). 중복 판정 키';
COMMENT ON COLUMN TRANSACTIONS.created_by           IS '만든 사용자';
COMMENT ON COLUMN TRANSACTIONS.created_at           IS '만든 시각';
COMMENT ON COLUMN TRANSACTIONS.updated_by           IS '마지막으로 바꾼 사용자';
COMMENT ON COLUMN TRANSACTIONS.updated_at           IS '마지막 변경 시각(가져오기 basis 지문에도 쓰임)';

-- ---------------------------------------------------------------- 분류 규칙·메모·모아보기
COMMENT ON TABLE  CLASSIFICATION_RULE                IS '분류 규칙(가져오기 자동 분류). 사용자 규칙(최근 저장 순) → 기본 규칙(정의 순), 처음 맞는 하나만 적용';
COMMENT ON COLUMN CLASSIFICATION_RULE.id             IS '규칙 id';
COMMENT ON COLUMN CLASSIFICATION_RULE.ledger_id      IS '개인 가계부';
COMMENT ON COLUMN CLASSIFICATION_RULE.ledger_type    IS '항상 personal';
COMMENT ON COLUMN CLASSIFICATION_RULE.keyword        IS '키워드. 비교 전 NFKC·소문자·공백 정리. 끝 공백은 의미 있음("CU ")';
COMMENT ON COLUMN CLASSIFICATION_RULE.match_type     IS '매칭: contains(포함) / equals(일치) / prefix(시작)';
COMMENT ON COLUMN CLASSIFICATION_RULE.category_id    IS '맞으면 넣을 소분류';
COMMENT ON COLUMN CLASSIFICATION_RULE.nature         IS '구분. null이면 소분류 구분을 따른다';
COMMENT ON COLUMN CLASSIFICATION_RULE.is_default     IS '기본 규칙인지(가계부 만들 때 들어감). 사용자 규칙은 false';
COMMENT ON COLUMN CLASSIFICATION_RULE.priority       IS '적용 순서(작을수록 먼저). 사용자 규칙은 저장할 때마다 맨 앞';
COMMENT ON COLUMN CLASSIFICATION_RULE.created_by     IS '만든 사용자';
COMMENT ON COLUMN CLASSIFICATION_RULE.created_at     IS '만든 시각';

COMMENT ON TABLE  MONTHLY_MEMO                IS '월 메모(가계부·달마다 하나)';
COMMENT ON COLUMN MONTHLY_MEMO.ledger_id      IS '가계부';
COMMENT ON COLUMN MONTHLY_MEMO.year_month     IS '대상 달(YYYY-MM)';
COMMENT ON COLUMN MONTHLY_MEMO.content        IS '메모 내용';
COMMENT ON COLUMN MONTHLY_MEMO.updated_by     IS '마지막으로 바꾼 사용자';
COMMENT ON COLUMN MONTHLY_MEMO.updated_at     IS '마지막 변경 시각';

COMMENT ON TABLE  SAVED_VIEW                  IS '모아보기(내역 화면 칩). 대분류·소분류 묶음을 저장해 두고 골라 본다';
COMMENT ON COLUMN SAVED_VIEW.id               IS '모아보기 id';
COMMENT ON COLUMN SAVED_VIEW.ledger_id        IS '가계부';
COMMENT ON COLUMN SAVED_VIEW.name             IS '이름(예: 고정지출, 통신비)';
COMMENT ON COLUMN SAVED_VIEW.nature_filter    IS '구분으로 거르기(예: fixed). null = 분류 조건만';
COMMENT ON COLUMN SAVED_VIEW.sort_order       IS '표시 순서';

COMMENT ON TABLE  SAVED_VIEW_FILTER               IS '모아보기에 들어가는 분류 조건';
COMMENT ON COLUMN SAVED_VIEW_FILTER.view_id       IS '모아보기';
COMMENT ON COLUMN SAVED_VIEW_FILTER.group_id      IS '대분류';
COMMENT ON COLUMN SAVED_VIEW_FILTER.category_id   IS '소분류. null = 대분류 전체';

-- ---------------------------------------------------------------- 뷰
COMMENT ON VIEW V_MONTHLY_SUMMARY     IS '개인 가계부 월별 합계(숨김 제외): 수입·저축성·고정·변동·건수';
COMMENT ON VIEW V_GROUP_TRANSACTIONS  IS '그룹에 보이는 내역: 공유된 내역 + 주인 구성원 + 그룹 소분류(연결 없으면 null = 미분류). 숨김 제외';

-- ---------------------------------------------------------------- 그룹 알림 (2차 M6)
COMMENT ON TABLE  LEDGER_EVENT                    IS '그룹 알림 이벤트(합류·나감·내보냄·공유 해제·그룹장 변경·닫힘)';
COMMENT ON COLUMN LEDGER_EVENT.id                 IS '이벤트 id';
COMMENT ON COLUMN LEDGER_EVENT.group_ledger_id    IS '그룹 가계부';
COMMENT ON COLUMN LEDGER_EVENT.type               IS '이벤트 종류';
COMMENT ON COLUMN LEDGER_EVENT.member_id          IS '대상 구성원';
COMMENT ON COLUMN LEDGER_EVENT.count              IS 'member_unshared일 때 공유 해제한 내역 수';
COMMENT ON COLUMN LEDGER_EVENT.created_by         IS '일으킨 사용자';
COMMENT ON COLUMN LEDGER_EVENT.created_at         IS '발생 시각';

COMMENT ON TABLE  LEDGER_EVENT_ACK                IS '알림 확인 기록(사용자별). 확인 안 한 사람에게만 알림';
COMMENT ON COLUMN LEDGER_EVENT_ACK.event_id       IS '이벤트';
COMMENT ON COLUMN LEDGER_EVENT_ACK.user_id        IS '확인한 사용자';
COMMENT ON COLUMN LEDGER_EVENT_ACK.acked_at       IS '확인 시각';

-- ---------------------------------------------------------------- 부채 (2차 M5)
COMMENT ON TABLE  LIABILITY                       IS '부채(대출·사내대출·할부·렌탈). 남은 원금·회차·완납 예정일 계산용. 개인 가계부만';
COMMENT ON COLUMN LIABILITY.id                    IS '부채 id';
COMMENT ON COLUMN LIABILITY.ledger_id             IS '개인 가계부';
COMMENT ON COLUMN LIABILITY.ledger_type           IS '항상 personal';
COMMENT ON COLUMN LIABILITY.is_shared             IS '그룹 화면 부채 요약에 보일지';
COMMENT ON COLUMN LIABILITY.kind                  IS '종류: loan / company_loan / installment / rental / other';
COMMENT ON COLUMN LIABILITY.name                  IS '이름';
COMMENT ON COLUMN LIABILITY.lender                IS '금융사·회사·렌탈사';
COMMENT ON COLUMN LIABILITY.principal             IS '처음 원금(원). 렌탈은 null';
COMMENT ON COLUMN LIABILITY.rate_bp               IS '시작 금리(bp, 1%=100). 변경은 liability_rate_change';
COMMENT ON COLUMN LIABILITY.repayment             IS '상환 방식: equal_payment(원리금균등) / equal_principal(원금균등) / bullet(만기일시) / fixed(정액)';
COMMENT ON COLUMN LIABILITY.start_date            IS '시작일';
COMMENT ON COLUMN LIABILITY.maturity_date         IS '만기일';
COMMENT ON COLUMN LIABILITY.total_installments    IS '총 회차';
COMMENT ON COLUMN LIABILITY.pay_day               IS '상환일(1~31)';
COMMENT ON COLUMN LIABILITY.fixed_payment         IS 'fixed 방식의 월 상환액(원)';
COMMENT ON COLUMN LIABILITY.as_of_month           IS '기준 달(YYYY-MM) — 이 달 상환 후 잔액을 opening_principal로 입력';
COMMENT ON COLUMN LIABILITY.opening_principal     IS '기준 달 상환 후 남은 원금(할부·렌탈은 남은 총액)';
COMMENT ON COLUMN LIABILITY.repay_mode            IS '상환 반영: recurring(정기 항목 연결) / assume(예정대로 간주) / manual(수동 기록)';
COMMENT ON COLUMN LIABILITY.recurring_item_id     IS 'recurring일 때 연결한 정기 항목';
COMMENT ON COLUMN LIABILITY.closed_at             IS '완납·해지일';
COMMENT ON COLUMN LIABILITY.memo                  IS '메모';
COMMENT ON COLUMN LIABILITY.created_by            IS '만든 사용자';
COMMENT ON COLUMN LIABILITY.created_at            IS '만든 시각';
COMMENT ON COLUMN LIABILITY.updated_at            IS '마지막 변경 시각';

COMMENT ON TABLE  LIABILITY_RATE_CHANGE                   IS '부채 금리 변경 이력';
COMMENT ON COLUMN LIABILITY_RATE_CHANGE.liability_id      IS '부채';
COMMENT ON COLUMN LIABILITY_RATE_CHANGE.effective_month   IS '적용 시작 달(YYYY-MM)';
COMMENT ON COLUMN LIABILITY_RATE_CHANGE.rate_bp           IS '새 금리(bp)';

COMMENT ON TABLE  LIABILITY_PAYMENT               IS '부채 수동 상환 기록(중도상환·잔액 맞춤). 정기 항목·간주 상환은 조회 때 계산';
COMMENT ON COLUMN LIABILITY_PAYMENT.id            IS '기록 id';
COMMENT ON COLUMN LIABILITY_PAYMENT.liability_id  IS '부채';
COMMENT ON COLUMN LIABILITY_PAYMENT.paid_on       IS '날짜';
COMMENT ON COLUMN LIABILITY_PAYMENT.kind          IS 'extra(원금 추가 상환) / adjust(그 날짜 기준 잔액으로 맞춤)';
COMMENT ON COLUMN LIABILITY_PAYMENT.amount        IS 'extra: 상환한 원금 / adjust: 남은 원금(원)';
COMMENT ON COLUMN LIABILITY_PAYMENT.memo          IS '메모';
COMMENT ON COLUMN LIABILITY_PAYMENT.created_by    IS '만든 사용자';
COMMENT ON COLUMN LIABILITY_PAYMENT.created_at    IS '만든 시각';

-- ---------------------------------------------------------------- 예적금 (2차 M5)
COMMENT ON TABLE  SAVINGS_PRODUCT                     IS '예적금(예금·적금·청약). 납입 누계·만기 예상 수령액 계산용. 개인 가계부만';
COMMENT ON COLUMN SAVINGS_PRODUCT.id                  IS '예적금 id';
COMMENT ON COLUMN SAVINGS_PRODUCT.ledger_id           IS '개인 가계부';
COMMENT ON COLUMN SAVINGS_PRODUCT.ledger_type         IS '항상 personal';
COMMENT ON COLUMN SAVINGS_PRODUCT.is_shared           IS '그룹 화면 예적금 요약에 보일지';
COMMENT ON COLUMN SAVINGS_PRODUCT.kind                IS '종류: deposit(예금) / installment_savings(적금) / housing_subscription(청약) / other';
COMMENT ON COLUMN SAVINGS_PRODUCT.name                IS '이름';
COMMENT ON COLUMN SAVINGS_PRODUCT.bank                IS '은행';
COMMENT ON COLUMN SAVINGS_PRODUCT.start_date          IS '가입일';
COMMENT ON COLUMN SAVINGS_PRODUCT.maturity_date       IS '만기일(청약은 null 가능)';
COMMENT ON COLUMN SAVINGS_PRODUCT.rate_bp             IS '금리(bp, 1%=100)';
COMMENT ON COLUMN SAVINGS_PRODUCT.interest            IS '이자 방식: simple(단리) / monthly_compound(월복리)';
COMMENT ON COLUMN SAVINGS_PRODUCT.tax                 IS '과세: general(일반) / preferential(우대) / tax_free(비과세)';
COMMENT ON COLUMN SAVINGS_PRODUCT.principal           IS '예금 원금(원)';
COMMENT ON COLUMN SAVINGS_PRODUCT.monthly_amount      IS '적금·청약 월 납입액(원)';
COMMENT ON COLUMN SAVINGS_PRODUCT.as_of_month         IS '기준 달(YYYY-MM) — 그때까지 납입액을 opening_paid로 입력';
COMMENT ON COLUMN SAVINGS_PRODUCT.opening_paid        IS '기준 달까지 납입한 금액(원)';
COMMENT ON COLUMN SAVINGS_PRODUCT.recurring_item_id   IS '납입과 연결한 정기 항목';
COMMENT ON COLUMN SAVINGS_PRODUCT.auto_renew          IS '만기 자동 재예치';
COMMENT ON COLUMN SAVINGS_PRODUCT.status              IS 'active / matured(만기) / closed(해지)';
COMMENT ON COLUMN SAVINGS_PRODUCT.closed_on           IS '만기·해지일';
COMMENT ON COLUMN SAVINGS_PRODUCT.received_amount     IS '만기·해지 때 실제 받은 금액(원)';
COMMENT ON COLUMN SAVINGS_PRODUCT.memo                IS '메모';
COMMENT ON COLUMN SAVINGS_PRODUCT.created_by          IS '만든 사용자';
COMMENT ON COLUMN SAVINGS_PRODUCT.created_at          IS '만든 시각';
COMMENT ON COLUMN SAVINGS_PRODUCT.updated_at          IS '마지막 변경 시각';

COMMENT ON TABLE  SAVINGS_DEPOSIT                 IS '예적금 수동 납입 기록(정기 항목 매칭분은 계산)';
COMMENT ON COLUMN SAVINGS_DEPOSIT.id              IS '기록 id';
COMMENT ON COLUMN SAVINGS_DEPOSIT.savings_id      IS '예적금';
COMMENT ON COLUMN SAVINGS_DEPOSIT.paid_on         IS '납입일';
COMMENT ON COLUMN SAVINGS_DEPOSIT.amount          IS '납입액(원)';
COMMENT ON COLUMN SAVINGS_DEPOSIT.memo            IS '메모';
COMMENT ON COLUMN SAVINGS_DEPOSIT.created_by      IS '만든 사용자';
COMMENT ON COLUMN SAVINGS_DEPOSIT.created_at      IS '만든 시각';

-- ---------------------------------------------------------------- 모임 장부 (2차 M7)
COMMENT ON TABLE  CLUB                        IS '모임 장부(회비·지출을 함께 관리하는 모임). 개인·그룹 가계부와 별개';
COMMENT ON COLUMN CLUB.id                     IS '모임 id';
COMMENT ON COLUMN CLUB.name                   IS '모임 이름';
COMMENT ON COLUMN CLUB.start_month            IS '장부 시작 달(YYYY-MM)';
COMMENT ON COLUMN CLUB.opening_balance        IS '시작 잔액(원)';
COMMENT ON COLUMN CLUB.dues_amount            IS '회비(원). 0 = 회비 없음';
COMMENT ON COLUMN CLUB.dues_cycle             IS '회비 주기: monthly / every_n_months / yearly';
COMMENT ON COLUMN CLUB.dues_cycle_months      IS 'every_n_months일 때 몇 달마다';
COMMENT ON COLUMN CLUB.dues_cycle_month       IS 'yearly일 때 몇 월';
COMMENT ON COLUMN CLUB.dues_day               IS '회비 날짜(1~31)';
COMMENT ON COLUMN CLUB.dissolved_at           IS '해산 시각(이후 읽기 전용)';
COMMENT ON COLUMN CLUB.created_by             IS '만든 사용자';
COMMENT ON COLUMN CLUB.created_at             IS '만든 시각';

COMMENT ON TABLE  CLUB_MEMBER                 IS '모임원. 가입자가 아니어도 이름만으로 둘 수 있다';
COMMENT ON COLUMN CLUB_MEMBER.id              IS '모임원 id';
COMMENT ON COLUMN CLUB_MEMBER.club_id         IS '모임';
COMMENT ON COLUMN CLUB_MEMBER.user_id         IS '연결된 사용자(없으면 이름만 있는 모임원)';
COMMENT ON COLUMN CLUB_MEMBER.email           IS '초대 이메일(소문자). 첫 로그인 때 user_id 연결';
COMMENT ON COLUMN CLUB_MEMBER.name            IS '모임 안 이름(유일)';
COMMENT ON COLUMN CLUB_MEMBER.role            IS '역할: owner(모임장) / treasurer(총무) / member';
COMMENT ON COLUMN CLUB_MEMBER.joined_month    IS '가입 달(YYYY-MM) — 이 달부터 회비 대상';
COMMENT ON COLUMN CLUB_MEMBER.left_month      IS '탈퇴 달(YYYY-MM)';
COMMENT ON COLUMN CLUB_MEMBER.sort_order      IS '표시 순서';

COMMENT ON TABLE  CLUB_ENTRY                  IS '모임 장부 항목(회비 납부·수입·지출·이자)';
COMMENT ON COLUMN CLUB_ENTRY.id               IS '항목 id';
COMMENT ON COLUMN CLUB_ENTRY.club_id          IS '모임';
COMMENT ON COLUMN CLUB_ENTRY.entry_date       IS '날짜';
COMMENT ON COLUMN CLUB_ENTRY.kind             IS '종류: dues(회비) / income / expense / interest(이자)';
COMMENT ON COLUMN CLUB_ENTRY.description      IS '내용';
COMMENT ON COLUMN CLUB_ENTRY.amount           IS '금액(원, 양수)';
COMMENT ON COLUMN CLUB_ENTRY.payer_id         IS 'dues일 때 낸 모임원';
COMMENT ON COLUMN CLUB_ENTRY.for_month        IS 'dues일 때 해당 달(YYYY-MM)';
COMMENT ON COLUMN CLUB_ENTRY.memo             IS '메모';
COMMENT ON COLUMN CLUB_ENTRY.created_by       IS '만든 사용자';
COMMENT ON COLUMN CLUB_ENTRY.created_at       IS '만든 시각';
COMMENT ON COLUMN CLUB_ENTRY.updated_by       IS '마지막으로 바꾼 사용자';
COMMENT ON COLUMN CLUB_ENTRY.updated_at       IS '마지막 변경 시각';

COMMENT ON TABLE  CLUB_ATTACHMENT                 IS '모임 장부 첨부(영수증·이체 화면). 파일은 NAS 볼륨, DB에는 메타데이터만';
COMMENT ON COLUMN CLUB_ATTACHMENT.id              IS '첨부 id';
COMMENT ON COLUMN CLUB_ATTACHMENT.entry_id        IS '장부 항목';
COMMENT ON COLUMN CLUB_ATTACHMENT.storage_key     IS '저장 경로(attachments/ 아래, 추측 불가한 uuid 이름)';
COMMENT ON COLUMN CLUB_ATTACHMENT.content_type    IS '파일 형식(jpeg·png·webp·heic·pdf)';
COMMENT ON COLUMN CLUB_ATTACHMENT.size_bytes      IS '크기(바이트, 10MB 이하)';
COMMENT ON COLUMN CLUB_ATTACHMENT.original_name   IS '올린 파일 원래 이름';
COMMENT ON COLUMN CLUB_ATTACHMENT.created_by      IS '올린 사용자';
COMMENT ON COLUMN CLUB_ATTACHMENT.created_at      IS '올린 시각';

-- ---------------------------------------------------------------- 로그인 세션 (Spring Session JDBC, V2)
COMMENT ON TABLE  SPRING_SESSION                          IS '로그인 세션(Spring Session JDBC가 관리)';
COMMENT ON COLUMN SPRING_SESSION.primary_id               IS '세션 행 id';
COMMENT ON COLUMN SPRING_SESSION.session_id               IS '세션 id(쿠키 값과 대응)';
COMMENT ON COLUMN SPRING_SESSION.creation_time            IS '만든 시각(epoch ms)';
COMMENT ON COLUMN SPRING_SESSION.last_access_time         IS '마지막 접근 시각(epoch ms)';
COMMENT ON COLUMN SPRING_SESSION.max_inactive_interval    IS '비활동 만료 시간(초)';
COMMENT ON COLUMN SPRING_SESSION.expiry_time              IS '만료 시각(epoch ms) — 1분마다 지난 세션 정리';
COMMENT ON COLUMN SPRING_SESSION.principal_name           IS '로그인 사용자(app_user.id)';

COMMENT ON TABLE  SPRING_SESSION_ATTRIBUTES                       IS '세션 속성(Spring Session JDBC가 관리)';
COMMENT ON COLUMN SPRING_SESSION_ATTRIBUTES.session_primary_id    IS '세션';
COMMENT ON COLUMN SPRING_SESSION_ATTRIBUTES.attribute_name        IS '속성 이름';
COMMENT ON COLUMN SPRING_SESSION_ATTRIBUTES.attribute_bytes       IS '직렬화된 속성 값';
