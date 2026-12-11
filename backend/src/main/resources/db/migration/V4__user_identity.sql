-- 로그인 수단 분리 (결정 2026-12-11): app_user.google_sub → user_identity(provider, subject)
-- 한 회원(app_user)에 로그인 수단(Google·카카오·네이버·애플)을 여러 개 연결할 수 있게 한다.
-- 정책: 로그인은 "인증된 이메일이 허용 목록에 있을 때만"(app_user.email 필수 유지).
--       다른 수단은 같은 이메일이어도 자동으로 합치지 않고, 로그인한 상태에서 설정 화면에서 연결한다.
-- local = 로그인 전 로컬 모드의 개발 사용자(dev 프로필 전용). 운영에서는 쓰지 않는다.

CREATE TYPE AUTH_PROVIDER AS ENUM ('google', 'kakao', 'naver', 'apple', 'local');

CREATE TABLE USER_IDENTITY (
  id              uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid          NOT NULL REFERENCES APP_USER(id) ON DELETE CASCADE,
  provider        auth_provider NOT NULL,
  subject         text          NOT NULL CHECK (length(subject) > 0),
  email           text          CHECK (email = lower(email)),
  email_verified  boolean       NOT NULL DEFAULT false,
  linked_at       timestamptz   NOT NULL DEFAULT now(),
  last_login_at   timestamptz,
  UNIQUE (provider, subject),
  UNIQUE (user_id, provider)
);
CREATE INDEX IX_USER_IDENTITY_USER ON USER_IDENTITY (user_id);

-- 기존 회원의 Google 식별자를 옮긴다(로컬 개발 사용자는 local로)
   INSERT
     INTO USER_IDENTITY
        ( user_id
        , provider
        , subject
        , email
        , email_verified
        , linked_at
        , last_login_at
        )
   SELECT A.id
        , CASE WHEN A.google_sub = 'local-dev' THEN 'local' ELSE 'google' END::auth_provider
        , A.google_sub
        , A.email
        , TRUE
        , A.created_at
        , A.last_login_at
     FROM APP_USER  A;

ALTER TABLE APP_USER DROP COLUMN google_sub;

COMMENT ON TABLE  APP_USER                       IS '회원. 로그인 수단은 user_identity(여러 개 연결 가능). 세션의 principal 이름 = id';
COMMENT ON COLUMN APP_USER.email                 IS '대표 이메일(소문자, 인증된 것만). 허용 목록·초대와 맞춰 본다';
COMMENT ON COLUMN APP_USER.name                  IS '표시 이름(처음 로그인한 수단의 프로필 이름). 그룹 호칭의 기본값';

COMMENT ON TABLE  USER_IDENTITY                  IS '로그인 수단(간편로그인 계정). (provider, subject)로 회원을 찾는다. 한 회원은 수단마다 하나씩 연결';
COMMENT ON COLUMN USER_IDENTITY.id               IS '로그인 수단 id';
COMMENT ON COLUMN USER_IDENTITY.user_id          IS '회원';
COMMENT ON COLUMN USER_IDENTITY.provider         IS '제공자: google / kakao / naver / apple / local(로그인 전 로컬 모드 개발 사용자)';
COMMENT ON COLUMN USER_IDENTITY.subject          IS '제공자의 고유 사용자 식별자(Google sub, 카카오 회원번호, 네이버 id, 애플 sub). 바뀌지 않는 값';
COMMENT ON COLUMN USER_IDENTITY.email            IS '그 수단이 알려 준 이메일(소문자). 없거나 가림 주소일 수 있다';
COMMENT ON COLUMN USER_IDENTITY.email_verified   IS '제공자가 이메일 인증을 확인했는지';
COMMENT ON COLUMN USER_IDENTITY.linked_at        IS '연결한 시각';
COMMENT ON COLUMN USER_IDENTITY.last_login_at    IS '이 수단으로 마지막 로그인한 시각';
