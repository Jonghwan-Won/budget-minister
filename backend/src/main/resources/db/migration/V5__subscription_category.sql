-- 통신비 › 구독서비스(고정) 소분류와 기본 규칙(OPENAI·CHATGPT·ANTHROPIC·CLAUDE) 추가 (결정 2026-12-11)
-- 새 개인 가계부는 resources/seed(categories.json·rules.json)로 들어간다. 이 파일은 이미 만들어진 개인 가계부에만 같은 내용을 채운다.
-- 사용자가 이미 같은 이름을 만들었거나 같은 키워드의 기본 규칙이 있으면 건너뛴다.

-- 1) 통신비 대분류 맨 뒤에 구독서비스 소분류
   INSERT
     INTO CATEGORY
        ( group_id
        , name
        , nature
        , sort_order
        )
   SELECT A.id
        , '구독서비스'
        , 'fixed'
        , COALESCE((SELECT MAX(C.sort_order)
                      FROM CATEGORY  C
                     WHERE 1=1
                       AND C.group_id = A.id), -1) + 1
     FROM CATEGORY_GROUP  A
     JOIN LEDGER          B
       ON A.ledger_id = B.id
    WHERE 1=1
      AND B.type = 'personal'
      AND A.name = '통신비'
      AND NOT EXISTS (SELECT 1
                        FROM CATEGORY  D
                       WHERE 1=1
                         AND D.group_id = A.id
                         AND D.name = '구독서비스');

-- 2) 기본 규칙을 기존 기본 규칙 뒤에 덧붙인다(사용자 규칙이 항상 먼저 적용되므로 순서 영향 없음)
   INSERT
     INTO CLASSIFICATION_RULE
        ( ledger_id
        , keyword
        , match_type
        , category_id
        , is_default
        , priority
        )
   SELECT B.id
        , K.keyword
        , 'contains'
        , C.id
        , TRUE
        , COALESCE((SELECT MAX(R.priority)
                      FROM CLASSIFICATION_RULE  R
                     WHERE 1=1
                       AND R.ledger_id = B.id
                       AND R.is_default), 0) + K.ord
     FROM LEDGER          B
     JOIN CATEGORY_GROUP  A
       ON A.ledger_id = B.id
      AND A.name = '통신비'
     JOIN CATEGORY        C
       ON C.group_id = A.id
      AND C.name = '구독서비스'
    CROSS
     JOIN (VALUES ('OPENAI', 1), ('CHATGPT', 2), ('ANTHROPIC', 3), ('CLAUDE', 4)) AS K (keyword, ord)
    WHERE 1=1
      AND B.type = 'personal'
      AND NOT EXISTS (SELECT 1
                        FROM CLASSIFICATION_RULE  E
                       WHERE 1=1
                         AND E.ledger_id = B.id
                         AND E.is_default
                         AND E.keyword = K.keyword);
