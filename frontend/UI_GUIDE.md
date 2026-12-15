# UI 가이드 — 가계부장관 프론트

공통 UI와 컴포넌트 기준. 실제 모양은 개발 서버의 **`/guide`** 화면에서 확인한다(운영 빌드에서는 열리지 않음). 실제 화면·데모 머리글의 **UI 가이드** 버튼으로 들어가고, 가이드 제목(가계부장관)이나 **내 가계부로** 버튼으로 돌아온다.
디자인 근거는 `budget-minister-docs/04_화면설계서.md` 7절(토큰)·8절(문구), 스택 결정은 07장 3.3.

## 1. 스택
- **Tailwind CSS 4 + shadcn/ui(new-york, Radix)**. 다른 UI 라이브러리(MUI 등)·CSS Modules·styled-components는 쓰지 않는다.
- 스타일은 **Tailwind 클래스**로만. 전역 CSS(`globals.css`)에는 토큰, `@layer base`, 여러 화면이 쓰는 클래스(`.num`, `.band`, `.section-title`)만 둔다.
- `style={{}}`는 **계산된 값**(막대 너비 %, CSS 변수 주입)에만 쓴다.

## 2. 토큰
| 토큰 | Tailwind | 용도 |
|---|---|---|
| `--bg` | `bg-background` | 바탕 |
| `--ink` | `text-ink` `bg-ink` `border-ink` | 글자·괘선·저축성·주 버튼·포커스 외곽선(`--ring`)·hover 외곽선 |
| `--mut` | `text-mut` | 보조 글자 |
| `--line` | `border-line` | 굵은 괘선·컨트롤 테두리 |
| `--soft` | `bg-soft` | 칸 배경·hover |
| `--red` | `text-signal` `bg-signal` `border-signal` | 변동지출·예산 초과·적자·더 쓴 지출(▲)·선택 탭 밑줄 — 아래 "빨강 쓰는 법" |
| `--fix` | `bg-fixed` `border-fixed` | 고정지출 |
| `--grey` | `border-grey` `text-grey` | 얇은 구분선·수입 |
| `--ok` | `text-ok` | 완료 표시(토스트 체크 아이콘)에만. 검정 토스트 위에 쓰므로 라이트는 밝은 초록, 다크는 진한 초록 |
| `--blue` | `text-blue` | 들어온 돈(달력 입금)·전월보다 덜 쓴 지출(▼)에만. 더 쓴 지출(▲)은 `text-signal` |

- 컴포넌트에 **hex·rgb·Tailwind 기본 색(`text-red-500`, `bg-gray-100` …)을 쓰지 않는다.** 새 색이 필요하면 토큰부터 추가한다.
- 다크 모드는 토큰이 바꾼다. 컴포넌트에 `dark:` 색을 따로 쓰지 않는다.

### 빨강 쓰는 법
빨강 하나에 여러 뜻이 겹치지 않게, **모양**으로 상태를 나눈다.

| 상태 | 표현 | 부품 |
|---|---|---|
| 보통 변동지출 | 빨간 숫자 | `text-signal`, `NatureChip` |
| 예산 초과 | 빨간 채움 배지 + 흰 숫자 + "초과", 진행 막대 빨강 | `BudgetLeft`, `Badge variant="alert"`, `Meter`(100% 넘을 때만 빨강, 안이면 검정) |
| 적자 | 빼기 기호(−) + "적자" 글자 | `KeptText`, `KpiSummary`(모은 돈 → 적자), `signedMan` |
| 전월 대비 | ▲ 빨강(더 씀) / ▼ 파랑(덜 씀) — 기호와 색 함께 | `DiffAmount` |
| 선택 상태 | 검정 굵은 글자 + 빨간 밑줄 | `Tabs`, `TopTabs` |
| 포커스 | **검정** 3px 외곽선(다크는 흰색) | 전역 `:focus-visible`, `outline-ring` |

- 강조 문구·hover 테두리에는 빨강을 쓰지 않는다(hover는 `outline-ink`·`bg-soft`).

## 3. 모양 규칙
- **모서리 0.** `rounded-*` 금지. 예외: 모아보기 칩만 `rounded-full`.
- **그림자 없음.** `shadow-*` 금지. 구분은 괘선(2px `border-line`, 얇은 선 1px `border-grey`)으로.
- **누르는 모든 것은 최소 높이 44px**(`min-h-11`). 아이콘 버튼은 44×44(`size="icon"`).
- 컨트롤 테두리는 **2px**. 포커스는 3px 시그널 레드 외곽선(전역 `:focus-visible`).
- **모션 없음.** 등장·전환 애니메이션을 넣지 않는다(`prefers-reduced-motion`도 존중).
- 폭 360px에서 가로 스크롤이 생기지 않게. 넓은 표는 600px 이하에서 행을 세로 카드로.
- 컨트롤 테두리·포커스: 포커스 외곽선은 검정(`--ring` = `--ink`).

### 목록의 칩은 고정 칸
- 칩·배지(구분·사람·상태)는 **글 흐름 안에 넣지 않고** 같은 폭의 칸에 둔다. 위아래 줄의 칩이 한 줄로 서야 한다.
- 보조 정보(분류·결제수단·회차·예상과 차이·환불·할인)는 칩 뒤가 아니라 **이름이나 금액 아래 작은 글씨**로.
- 칸이 비는 줄(수입 줄의 구분 칩 등)도 칸은 남겨 정렬을 지킨다.
- 내역 줄: `ledgerRowCols(member)` — `[시간 3.6em] [사람 3.2em·그룹만] 내용 [구분 3.6em] 금액 7.2em`, 좁으면 시간 칸을 뺀다.
- 출금 확인 줄: `RecurringLine` — `출금일 [사람] 이름 [구분] 금액 [상태 5.4em]`, 좁으면 상태 칩을 금액 아래로.

### 줄바꿈·모바일
- 전역 `body`에 `word-break: keep-all` + `overflow-wrap: break-word`: 한글은 띄어쓰기 단위로만 줄을 바꾸고, 너무 긴 낱말만 쪼갠다. 한 글자씩 내려가는 일이 없게.
- 배지·"그룹/개인"·단계 이름처럼 짧은 표시는 `whitespace-nowrap`.
- 상단 탭은 640px 미만에서 짧은 이름(`TopTab.short`), 넘치면 가려진 쪽 끝을 흐리게 덮는다. 현재 탭은 보이게 옮긴다.
- `KpiRow`는 모바일 2칸 격자에서 개수가 홀수면 마지막 칸을 두 칸 폭으로(빈칸 없음).
- 목록 화면 위 줄(월 선택·"+ 입력")은 모바일에서도 한 줄 — 실제 내역이 빨리 보이게. 버튼 이름은 좁으면 줄인다("+ 직접 입력" → "+ 입력").

## 4. 글자
| 용도 | 크기 | 클래스 |
|---|---|---|
| 화면 제목 | 30–48px, 900 | `AppHeader` 안 `h1` — 누르면 첫 화면 |
| 섹션 제목 | 18px, 700, 위 2px 괘선 | `<SectionTitle>` |
| 본문 | 16px | 기본 |
| 표 | 14px | `text-sm` |
| 보조 | 13px | `text-[13px] text-mut` |
| 숫자 | Archivo, 고정폭 | `.num` (금액·날짜·건수 전부) |

- 금액 표시는 `src/lib/money.ts`의 `won`/`man`/`m1`/`signedMan`(부호 붙인 만원), 비율은 `pct`(10배 넘으면 "999% 이상")만 쓴다. 화면에서 금액·비율을 다시 계산하지 않는다.

### 돈 문구
| 쓰지 않을 표시 | 바꾼 표시 | 부품 |
|---|---|---|
| -86만원씩 모았어요 | 한 달에 평균 N 쓰고, 평균 86만원씩 적자가 났어요. | `yearHeadline()` |
| 모은 돈 -236만원 | 적자 −236만원 | `KeptText`, `KpiSummary` |
| 남은 예산 -945,000 | [945,000 초과] 빨간 배지 | `BudgetLeft` |
| +-86만원 | −86만원 | `signedMan()` |
| 소비비율 15537% | 집계 기간 · 수입 대비 소비 999% 이상 + 안내 줄 | `RateLine`, `monthPeriod()`·`yearPeriod()` |

- 비율 줄(`RateLine`)은 항상 **집계 기간**을 앞에 붙인다(이번 달이면 "12월 1~15일 집계(오늘까지)"). 수입이 0이면 비율 대신 "수입이 아직 없어 비율은 계산하지 않았어요", 쓴 돈이 수입의 1.5배를 넘으면 "급여가 아직 안 들어왔거나 일부 기간만…" 안내를 덧붙인다.

## 5. 폴더와 이름
```
src/components/ui/      공통 부품(shadcn 기반 + 직접 만든 범용 부품). 파일 kebab-case, export PascalCase
src/components/kit.tsx  가계부 전용 표시 조각(KpiRow, NatureChip, MemberBadge, BarList, Meter, RecurringLine …)
src/components/*.tsx    앱 틀(AppHeader, TopTabs, ledger-scope, filters)
src/features/<화면>/    화면 전용 코드. 다른 화면에서 쓰게 되면 ui/ 또는 kit으로 올린다
```
- 이름 앞에 `Common` 같은 접두어를 붙이지 않는다. shadcn 이름(`Button`, `Dialog` …)을 그대로 쓴다.
- variant/size 이름은 아래 표에 있는 것만. 새 variant가 필요하면 부품 파일과 `/guide`를 같이 고친다.
- shadcn 부품을 새로 가져오면(`yarn dlx shadcn@4.24.1 add <이름>`) **바로** 이 문서 3절 규칙으로 고친다: `rounded-*`·`shadow-*`·애니메이션 제거, 높이 44px, 테두리 2px, `cn` import가 `@/lib/utils`인지 확인.

## 6. 부품 목록

### 동작
| 부품 | 언제 | variant / size |
|---|---|---|
| `Button` | 동작 실행 | `default`(주 버튼, 검정 채움 — 화면/영역에 하나) · `outline`(보조) · `ghost` · `destructive`(삭제·되돌리기) · `link` / `sm`·`default`(44px) · `lg`(52px) · `icon`(44×44) |
| `Button asChild` + `Link` | 화면 이동을 버튼 모양으로 | 이동은 반드시 `next/link` (`<button onClick={router.push}>` 금지) |
| `ConfirmDialog` | 되돌리기 어려운 동작 전 확인 | `destructive`면 빨간 확인 버튼. 바깥 클릭으로 닫히지 않음 |
| `Dialog` | 상세 보기·편집 같은 큰 내용 | 닫기 버튼 44×44. 내용이 길어질 수 있으면 제목·아래 버튼은 고정하고 가운데만 스크롤: `DialogContent`에 `max-h-[85dvh] grid-rows-[auto_minmax(0,1fr)_auto]`, 가운데 칸에 `-mx-6 overflow-y-auto px-6`. 좌우로 넘기는 상세 팝업은 내용 양과 상관없이 높이를 고정(`h-[min(80dvh,640px)]`)해 넘겨도 위치가 그대로이게 한다. 입력 칸이 많은 편집 창(내역 고치기)은 제목만 고정하고 버튼은 입력 칸 아래에 둬 함께 스크롤(`grid-rows-[auto_minmax(0,1fr)]`) |

- 브라우저 `confirm()`/`alert()`/`prompt()`는 쓰지 않는다.
- 끝난 동작의 짧은 결과(저장·수정·삭제 "고쳤어요.")는 `useToast()` 토스트로 — 화면 아래 가운데, 3초 뒤 사라짐. 오류·주의, 링크·버튼이 필요한 결과, 계속 보여야 하는 안내(가져오기 반영 결과 등)는 화면 안 `Notice`로.

### 입력
| 부품 | 언제 |
|---|---|
| `Field` | 이름 + 입력 칸 + 도움말/오류. **필수 칸은 `required`**(이름 옆 빨간 `*`) — "비워도 돼요" 같은 선택 안내는 쓰지 않는다. 저장할 때 빈 필수 칸은 `error`로 알리고 첫 칸으로 포커스, 칸에 `aria-required`·`aria-invalid` |
| 시간 입력 | `Input` + `lib/time.ts`(`formatTimeTyping`·`parseTime`). 숫자만 쳐도 된다(1430 → 14:30, 9 → 09:00), 칸을 벗어나면 HH:mm으로 다듬고 범위 밖은 저장 때 오류. 브라우저 기본 시간 칸(끝없이 도는 목록)은 쓰지 않는다 |
| `Input` · `Textarea` | 글자 입력. 날짜는 `type="date"`(YYYY-MM-DD, UTC로 바꾸지 않음) |
| `Select` | 5~20개 정도 중 하나(월, 거르기) |
| `Combobox` | 20개가 넘는 긴 목록, 또는 목록에 없는 값도 새로 넣어야 할 때(`allowCustom`, 예: 결제수단). 글자·초성(ㅅㅂ → 식비)으로 걸러 고른다. 새로 입력 글자 수는 `maxLength`로 서버 검증과 같게 막는다 |
| `CategorySelect` | 분류 고르기는 항상 이것: **대분류 ▸ 소분류 Select 두 칸**(소분류는 대분류에 연동, 소분류가 하나면 자동 선택). `allowTransfer`면 대분류 끝에 "이체 (집계 제외)" |
| `Segmented` | 2–4개 중 하나(가계부 전환, 보기 방식). 앞 칸을 먼저 골라야 할 때는 숨기지 말고 `disabled`로 자리를 지킨다(아래 칸이 움직이지 않게). 폼 안에서 다른 칸과 줄을 맞출 때는 `fill`(칸 너비 꽉 채움, 버튼 같은 너비) |
| `Checkbox` + `CheckField` | 켜기/끄기. 글자까지 눌리도록 항상 `CheckField`로 감싼다 |
| `Tabs` | 같은 화면 안에서 내용 묶음 전환 (화면 이동 탭은 `TopTabs`, 같은 모양) |

### 표시
| 부품 | 언제 |
|---|---|
| `Badge` | 짧은 상태 표시. `solid`·`outline`·`signal`(주의 글자)·`alert`(빨강 채움 — 예산 초과 같은 위험)·`fixed`·`muted`. 누르는 용도 아님 |
| `NatureChip` · `MemberBadge` | 구분·사람 표시 (Badge 기반). 개인 화면의 공유 여부는 칩이 아니라 분류 줄 끝 글자("그룹에 반영" / "개인만") |
| `RecurringStatusChip` | 정기 항목 이번 달 상태. 출금됨 `solid` · 금액 다름 `signal` · 미출금 `alert`(위험) · 예정 `outline` · 건너뜀 `muted`, 모두 같은 폭 |
| `ledgerRowCols()` · `RecurringLine` | 목록 줄 칸 규칙(위 "목록의 칩은 고정 칸"). 데모와 실제 화면이 같이 쓴다 |
| `AppHeader` | 화면 맨 위 틀(실제·데모·가이드 공용). 제목(누르면 `home`, 기본 `/`) + 정보 조각(`meta`, ·로 이음) + 오른쪽 버튼(`actions`, `size="sm"`) + 아래 탭(children). UI 가이드 바로가기는 개발 서버에서만 |
| `TopTabs` | 화면 이동 탭. `short`로 모바일 짧은 이름, 넘치면 끝 흐림 |
| `KpiSummary` | 한 달 요약(월간). 큰 숫자 셋 수입 / 지출(고정 + 변동) / 모은 돈(저축성 + 잔액)과 그 아래 구성(수입은 출처별). 모은 돈이 음수면 이름이 "적자", 값에 − |
| `RateLine` | 요약 아래 비율 줄: 집계 기간 + 수입 대비 저축·소비 + (children: 무지출 등) + 필요할 때 안내 |
| `BudgetLeft` · `KeptText` | 남은 예산(넘으면 빨간 "N 초과" 배지) · 모은 돈 짧은 표시(음수면 "적자 −N") |
| `DayAmounts` · `CalendarLegend` | 달력 칸 금액(+입금 파랑 / −지출, 변동 있는 날 빨강, 1만 원 미만은 원 단위)과 그 범례. 월간 지출 달력·내역 달력 공용 |
| `DiffAmount` | 지출의 전월 대비 차이. 더 씀 ▲ `text-signal`, 덜 씀 ▼ `text-blue`, 같으면 "같음". 표 칸은 화살표+금액, 문장 안에서는 `words`("65,932 더 씀") |
| `KpiRow` · `BarList` · `Meter` | 요약 숫자(모바일 홀수 개면 마지막 칸 두 칸 폭)·막대·진행 막대(100% 넘으면 빨강) |
| `Clip` (`components/clip.tsx`) | 한 줄 말줄임(…) 글자. PC는 마우스를 올리면(title) 전체, 모바일은 누르면 줄바꿈해 펼침. `BarList`·`KpiPart` 이름에 씀. 누르는 동작이 따로 있는 줄(내역 줄)은 `truncate` + `title`만 달고 전체는 고치기 창에서 본다 |
| `Table` | 목록 표. 숫자 열은 `num text-right` |
| `SectionTitle` | 섹션 제목 |

### 상태
| 부품 | 언제 |
|---|---|
| `EmptyState` | 보여 줄 것이 없을 때. 다음 행동이 있으면 `action`에 버튼 |
| `LoadingState` | 불러오는 중(글자만, 돌아가는 아이콘 없음) |
| `Notice` | 화면 위 안내 띠. `tone="signal"`은 주의(미분류 등) |
| `useToast()` | 끝난 동작의 결과 한 줄. 검정 바탕 + 초록 체크(`text-ok`), 3초 뒤 사라지고 누르면 바로 닫힘. `ToastProvider`는 루트 레이아웃에 있다 |

## 7. 접근성
- 아이콘만 있는 버튼은 `aria-label` 필수.
- 눌린 상태가 있는 버튼은 `aria-pressed`, 현재 화면 링크는 `aria-current="page"`.
- 입력 칸은 `Field`의 `htmlFor`/`id`로 이름을 연결한다. 체크박스는 `CheckField` 글자가 이름이 된다.

## 8. 바꿀 때
1. 부품 파일(`src/components/ui/*`)을 고친다.
2. `/guide`(`src/features/guide/GuideView.tsx`)에 견본을 추가·수정한다.
3. 이 문서의 표를 고친다.

## 9. 다이얼로그
- 입력 다이얼로그는 열릴 때 **첫 칸에 자동 포커스하지 않는다**(`onOpenAutoFocus`에서 막고 창에 포커스). 검색 칸이 첫 칸이면 목록이 저절로 펼쳐지기 때문.
- 다이얼로그 안의 검색 칸·선택 목록에서 `Esc`는 목록만 닫고 다이얼로그는 닫지 않는다.
