-- 정산 성격 수입 (결정 2026-12-11): 더치페이 정산·생활비/원리금 분담금·계좌 환불처럼 "남이 내 지출을 나눠 낸 돈".
-- 내역에는 수입 그대로 두고, 결산에서만 실수입(수입 − 정산)과 실제 부담 소비(소비성지출 − 정산)로 나눠 보여 준다.
-- 모은 돈은 양쪽에서 같은 금액을 빼므로 변하지 않는다.

ALTER TABLE CATEGORY
  ADD COLUMN is_settlement boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN CATEGORY.is_settlement IS '정산 성격 수입 소분류(더치페이 정산·분담금·계좌 환불). 결산의 실수입·실제 부담 소비 계산에서 뺀다. 수입 대분류의 소분류에만 켠다';

-- 이미 만들어진 개인 가계부의 수입 대분류 맨 뒤에 '정산·분담' 소분류를 추가한다(새 가계부는 resources/seed/categories.json).
-- 사용자가 이미 같은 이름을 만들었으면 건너뛴다.
   INSERT
     INTO CATEGORY
        ( group_id
        , name
        , nature
        , sort_order
        , is_settlement
        )
   SELECT A.id
        , '정산·분담'
        , 'income'
        , COALESCE((SELECT MAX(C.sort_order)
                      FROM CATEGORY  C
                     WHERE 1=1
                       AND C.group_id = A.id), -1) + 1
        , TRUE
     FROM CATEGORY_GROUP  A
     JOIN LEDGER          B
       ON A.ledger_id = B.id
    WHERE 1=1
      AND B.type = 'personal'
      AND A.type = 'income'
      AND NOT EXISTS (SELECT 1
                        FROM CATEGORY  D
                       WHERE 1=1
                         AND D.group_id = A.id
                         AND D.name = '정산·분담');
