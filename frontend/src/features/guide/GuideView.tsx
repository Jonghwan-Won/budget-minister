"use client";

import Link from "next/link";
import { useState } from "react";
import type { RecurringRow } from "@/api/types";
import { AppHeader } from "@/components/AppHeader";
import {
  BarList,
  BudgetLeft,
  CalendarLegend,
  DiffAmount,
  KeptText,
  KpiRow,
  KpiSummary,
  ledgerRowCols,
  MemberBadge,
  Meter,
  NatureChip,
  RateLine,
  RecurringLine,
  RecurringStatusChip,
  SectionTitle,
  yearHeadline,
} from "@/components/kit";
import { TopTabs } from "@/components/TopTabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox } from "@/components/ui/combobox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CheckField, Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState, LoadingState, Notice } from "@/components/ui/status";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { man, pct, signedMan, won } from "@/lib/money";
import { cn } from "@/lib/utils";

// 공통 UI 살아 있는 견본. 규칙 설명은 frontend/UI_GUIDE.md, 여기서는 실제 모양을 확인한다.
// 새 공통 부품을 만들거나 바꾸면 이 화면에도 견본을 추가한다.

const COLORS = [
  ["--bg", "bg-background", "바탕"],
  ["--ink", "bg-ink", "글자·괘선·저축성·주 버튼·포커스 외곽선"],
  ["--mut", "bg-mut", "보조 글자"],
  ["--soft", "bg-soft", "칸 배경·hover"],
  ["--red", "bg-signal", "변동지출·예산 초과·적자·더 쓴 지출(▲)·선택 탭 밑줄"],
  ["--fix", "bg-fixed", "고정지출"],
  ["--grey", "bg-grey", "얇은 구분선·수입"],
  ["--ok", "bg-ok", "완료 표시(토스트 체크)에만"],
  ["--blue", "bg-blue", "입금·전월보다 덜 쓴 값에만"],
] as const;

const GUIDE_GROUPS: [string, string[]][] = [
  ["식비", ["시장/마트", "외식/배달", "간식", "커피숍"]],
  ["주거비", ["관리비", "가스비", "전기세"]],
  ["통신비", ["핸드폰", "인터넷", "구독서비스"]],
  ["문화생활비", ["영화/관람", "OTT", "여행"]],
];
const GUIDE_CATEGORIES = GUIDE_GROUPS.flatMap(([g, cs]) => cs.map((c) => ({ value: `${g}/${c}`, label: `${g} › ${c}`, group: g })));

const GUIDE_ROWS = [
  { time: "10:17", who: "철수", desc: "CGV", meta: "문화생활비 › 영화/관람 · 현대카드", nature: "variable", amount: 26_840 },
  { time: "09:40", who: "영희", desc: "파킹통장", meta: "저축성지출 › 비상금 · 카카오페이", nature: "saving", amount: 300_000 },
  { time: "09:30", who: "철수", desc: "적금 납입", meta: "저축성지출 › 예/적금 · KB 입출금통장", nature: "saving", amount: 1_000_000 },
  { time: "08:00", who: "철수", desc: "아파트관리비", meta: "주거비 › 관리비 · KB 입출금통장", nature: "fixed", amount: 245_000 },
] as const;

const GUIDE_RECURRING: RecurringRow[] = [
  { itemId: "g1", name: "주택담보대출 원리금", memberId: "m1", mine: true, nature: "fixed", dayOfMonth: 1, installment: null, expectedAmount: 1_850_000, actualAmount: 1_850_000, status: "paid" },
  { itemId: "g2", name: "아파트 관리비", memberId: "m1", mine: true, nature: "fixed", dayOfMonth: 5, installment: null, expectedAmount: 220_000, actualAmount: 245_000, status: "amount_diff" },
  { itemId: "g3", name: "노트북 할부", memberId: "m1", mine: true, nature: "fixed", dayOfMonth: 12, installment: { current: 7, total: 10, last: false }, expectedAmount: 150_000, actualAmount: 150_000, status: "paid" },
  { itemId: "g4", name: "KT", memberId: "m2", mine: false, nature: "fixed", dayOfMonth: 15, installment: null, expectedAmount: 58_000, actualAmount: null, status: "missed" },
  { itemId: "g5", name: "파킹통장", memberId: "m2", mine: false, nature: "saving", dayOfMonth: 26, installment: null, expectedAmount: 300_000, actualAmount: null, status: "pending" },
];

/** 목차 — Spec의 id와 맞춘다 */
const SECTIONS: [string, string][] = [
  ["frame", "화면 틀"],
  ["colors", "색상"],
  ["red", "빨강 쓰는 법"],
  ["type", "글자"],
  ["wrap", "줄바꿈·모바일"],
  ["button", "Button"],
  ["input", "입력"],
  ["choose", "고르기"],
  ["badge", "배지·칩"],
  ["numbers", "숫자 조각"],
  ["rows", "목록 줄"],
  ["money", "적자·비율 문구"],
  ["table", "표"],
  ["state", "상태"],
  ["confirm", "확인창"],
];

function Spec({ id, title, note, children }: { id: string; title: string; note?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mb-12 scroll-mt-4">
      <SectionTitle note={note}>{title}</SectionTitle>
      {children}
    </section>
  );
}

function Code({ children }: { children: string }) {
  return <pre className="mt-3 overflow-x-auto bg-soft p-3 text-[13px] leading-relaxed">{children}</pre>;
}

export function GuideView() {
  const toast = useToast();
  const [scope, setScope] = useState<"me" | "group">("me");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [result, setResult] = useState("");
  const [name, setName] = useState("");
  const [pick, setPick] = useState("");

  return (
    <>
      <AppHeader
        meta={[<b key="g" className="text-ink">UI 가이드</b>, "공통 부품 견본", "개발 중에만 열림"]}
        actions={
          <>
            <Button asChild size="sm">
              <Link href="/">내 가계부로</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/demo">데모 보기</Link>
            </Button>
          </>
        }
      />
      <div className="band">
      <p className="mt-0 mb-4 text-[13px] text-mut">
        규칙 전문은 <code>frontend/UI_GUIDE.md</code>. 제목 <b className="text-ink">가계부장관</b>을 누르면 첫 화면(내역)으로 돌아가요.
      </p>
      <nav aria-label="가이드 목차" className="mb-10 flex flex-wrap gap-x-4 gap-y-1 border-y-2 border-line py-2 text-sm">
        {SECTIONS.map(([id, label]) => (
          <a key={id} href={`#${id}`} className="inline-flex min-h-11 items-center font-bold text-mut no-underline hover:text-ink">
            {label}
          </a>
        ))}
      </nav>

      <Spec id="frame" title="화면 틀" note="AppHeader + TopTabs — 실제 화면·데모·이 가이드 공용">
        <div className="border-2 border-grey">
          <AppHeader
            meta={["내 가계부", "로그인 전 로컬 모드", "이 PC에서만"]}
            actions={
              <>
                <Button variant="outline" size="sm">
                  데모 보기
                </Button>
                <Button variant="outline" size="sm">
                  UI 가이드
                </Button>
              </>
            }
          >
            <TopTabs base="/demo" />
          </AppHeader>
        </div>
        <ul className="mt-3 grid gap-1 text-[13px] text-mut">
          <li>제목을 누르면 첫 화면으로(데모는 <code>home=&quot;/demo&quot;</code>). 정보 줄은 조각 배열 — 조각 사이에 ·, 좁으면 조각 단위로 줄바꿈.</li>
          <li>오른쪽 버튼은 <code>Button size=&quot;sm&quot; variant=&quot;outline&quot;</code>, 주 동작 하나만 검정 채움. UI 가이드 바로가기는 개발 서버에서만 보인다.</li>
          <li>탭: 640px 미만은 짧은 이름(<code>short</code>: 항목 관리 → 항목, 엑셀 가져오기 → 가져오기). 그래도 넘치면 가려진 쪽 끝을 흐리게 덮어 밀 수 있음을 보인다.</li>
        </ul>
        <Code>{`<AppHeader meta={["내 가계부", "로그인 전 로컬 모드"]} actions={<Button size="sm" variant="outline" asChild>…</Button>}>
  <TopTabs tabs={[{ href: "/import", label: "엑셀 가져오기", short: "가져오기" }]} />
</AppHeader>`}</Code>
      </Spec>

      <Spec id="colors" title="색상 토큰" note="컴포넌트에 hex를 직접 쓰지 않는다 — 토큰 유틸만">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {COLORS.map(([token, cls, use]) => (
            <div key={token} className="flex items-center gap-3 border-b border-grey py-2">
              <span className={`size-10 flex-none border-2 border-line ${cls}`} />
              <span>
                <b className="block text-sm">
                  {token} <span className="font-normal text-mut">{cls}</span>
                </b>
                <small className="text-mut">{use}</small>
              </span>
            </div>
          ))}
        </div>
      </Spec>

      <Spec id="red" title="빨강 쓰는 법" note="같은 빨강이라도 모양을 달리해 '보통 지출'과 '위험'을 구분한다">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>상태</TableHead>
              <TableHead>표현</TableHead>
              <TableHead className="text-right">견본</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>보통 변동지출</TableCell>
              <TableCell className="text-mut">빨간 숫자</TableCell>
              <TableCell className="num text-right text-signal">−{won(12_000)}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell>예산 초과</TableCell>
              <TableCell className="text-mut">빨간 채움 배지 + 흰 숫자 + &ldquo;초과&rdquo;, 빨간 막대</TableCell>
              <TableCell className="text-right">
                <BudgetLeft budget={300_000} remaining={-45_000} />
              </TableCell>
            </TableRow>
            <TableRow>
              <TableCell>적자</TableCell>
              <TableCell className="text-mut">빼기 기호(−) + &ldquo;적자&rdquo; 글자</TableCell>
              <TableCell className="text-right">
                <KeptText kept={-2_360_000} />
              </TableCell>
            </TableRow>
            <TableRow>
              <TableCell>전월 대비</TableCell>
              <TableCell className="text-mut">▲ 빨강(더 씀) / ▼ 파랑(덜 씀) — 기호와 색을 함께</TableCell>
              <TableCell className="text-right">
                <DiffAmount diff={65_932} /> <DiffAmount diff={-12_000} />
              </TableCell>
            </TableRow>
            <TableRow>
              <TableCell>선택 상태</TableCell>
              <TableCell className="text-mut">검정 굵은 글자 + 빨간 밑줄(탭)</TableCell>
              <TableCell className="text-right">
                <span className="inline-block border-b-4 border-signal px-2 font-bold">월간</span>
              </TableCell>
            </TableRow>
            <TableRow>
              <TableCell>포커스</TableCell>
              <TableCell className="text-mut">검정 3px 외곽선(빨강 아님) — Tab 키로 확인</TableCell>
              <TableCell className="text-right">
                <Button size="sm" variant="outline">
                  Tab으로 와 보기
                </Button>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
        <p className="mt-2 text-[13px] text-mut">빨강을 강조 문구나 hover 테두리에 쓰지 않는다. hover는 검정 외곽선·옅은 회색 배경.</p>
      </Spec>

      <Spec id="type" title="글자" note="본문 Noto Sans KR · 숫자 Archivo(.num)">
        <div className="grid gap-3">
          <div className="text-[clamp(30px,5vw,48px)] leading-[1.05] font-black">화면 제목 30–48px</div>
          <h3 className="section-title">섹션 제목 18px · 위 2px 괘선 (SectionTitle)</h3>
          <p className="m-0">본문 16px — 이번 달 변동지출이 예산의 82%예요.</p>
          <p className="m-0 text-sm">표 14px — 2026-12-09 점심</p>
          <p className="m-0 text-[13px] text-mut">보조 13px — 합류 전 내역은 공유되지 않아요.</p>
          <p className="m-0">
            숫자 <b className="num text-[clamp(20px,3vw,34px)]">{won(1_234_500)}</b>{" "}
            <span className="num">{man(12_345_000)}</span>
          </p>
        </div>
      </Spec>

      <Spec id="wrap" title="줄바꿈·모바일" note="폭 360px에서 가로 스크롤 없음 · 한글은 낱말 단위로 줄바꿈">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="max-w-[200px] border-2 border-grey p-3 text-sm">
            <b className="mb-1 block text-[13px] text-mut">기본(전역 keep-all)</b>
            엑셀 파일을 자동 분류·검증한 뒤 반영해요.
          </div>
          <div className="max-w-[200px] border-2 border-grey p-3 text-sm [word-break:normal]">
            <b className="mb-1 block text-[13px] text-mut">하지 않을 것(글자 단위)</b>
            엑셀 파일을 자동 분류·검증한 뒤 반영해요.
          </div>
        </div>
        <ul className="mt-3 grid gap-1 text-[13px] text-mut">
          <li>
            <code>body</code>에 <code>word-break: keep-all</code> + <code>overflow-wrap: break-word</code>. 낱말 중간에서 끊기면 안 되는 짧은 표시(배지·“그룹”)는{" "}
            <code>whitespace-nowrap</code>.
          </li>
          <li>요약 숫자가 홀수 개면 모바일 2칸 격자에서 마지막 칸이 두 칸 폭(KpiRow가 알아서).</li>
          <li>목록 화면 위 줄(월 선택·입력 버튼)은 모바일에서도 한 줄, 버튼은 짧은 이름(“+ 입력”).</li>
          <li>옆으로 미는 칩·탭 줄은 스크롤바를 숨기고, 넘치면 끝을 흐리게.</li>
        </ul>
      </Spec>

      <Spec id="button" title="Button" note="최소 높이 44px · 2px 테두리 · 모서리 0">
        <div className="flex flex-wrap items-center gap-3">
          <Button>저장</Button>
          <Button variant="outline">취소</Button>
          <Button variant="ghost">더 보기</Button>
          <Button variant="destructive">삭제</Button>
          <Button variant="link">글자 링크</Button>
          <Button disabled>비활성</Button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button size="sm">sm 44px</Button>
          <Button>default 44px</Button>
          <Button size="lg">lg 52px</Button>
          <Button size="icon" variant="outline" aria-label="닫기">
            ✕
          </Button>
        </div>
        <Code>{`<Button>저장</Button>                       // 주 버튼: 화면에 하나
<Button variant="outline">취소</Button>     // 보조
<Button variant="destructive">삭제</Button> // 삭제·되돌리기 (ConfirmDialog와 함께)
<Button asChild><Link href="/ledger">내역</Link></Button> // 화면 이동은 Link`}</Code>
      </Spec>

      <Spec id="input" title="입력" note="Field = 이름 + 칸 + 도움말/오류">
        <div className="grid max-w-md gap-5">
          <Field label="분류 이름" htmlFor="g-name" help="대분류 안에서 겹치지 않게">
            <Input id="g-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="예: 식비" />
          </Field>
          <Field label="호칭" htmlFor="g-nick" error="같은 호칭이 이미 있어요.">
            <Input id="g-nick" defaultValue="철수" aria-invalid />
          </Field>
          <Field label="검색 칸 (Combobox)" help="긴 목록용. 타이핑하면 걸러져요. 예: 커피, ㅋㅍ, 구ㄷ">
            <Combobox
              aria-label="분류"
              value={pick}
              onChange={setPick}
              placeholder="분류 검색"
              options={GUIDE_CATEGORIES}
            />
          </Field>
          <Field label="월">
            <Select defaultValue="2026-12">
              <SelectTrigger aria-label="월" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="2026-12">2026년 12월</SelectItem>
                <SelectItem value="2026-11">2026년 11월</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="메모" htmlFor="g-memo">
            <Textarea id="g-memo" placeholder="이 달에 있었던 일" />
          </Field>
          <CheckField>
            <Checkbox defaultChecked /> 우리집에 반영
          </CheckField>
          <CheckField>
            <Checkbox disabled /> 비활성 체크
          </CheckField>
        </div>
      </Spec>

      <Spec id="choose" title="고르기" note="값 하나 고르기 2–4개 = Segmented · 5~20개 = Select · 긴 목록 = Combobox(초성 검색) · 내용 전환 = Tabs">
        <Segmented
          value={scope}
          onChange={setScope}
          label="가계부 전환"
          options={[
            ["me", "내 가계부"],
            ["group", "우리집"],
          ]}
        />
        <p className="mt-4 mb-2 text-[13px] text-mut">fill — 폼 안에서 칸 너비를 꽉 채우고 버튼을 같은 너비로</p>
        <div className="max-w-[240px]">
          <Segmented
            fill
            value="variable"
            onChange={() => {}}
            label="구분 견본"
            options={[
              ["variable", "변동"],
              ["fixed", "고정"],
              ["saving", "저축성"],
            ]}
          />
        </div>
        <Tabs defaultValue="categories" className="mt-6">
          <TabsList>
            <TabsTrigger value="categories">분류</TabsTrigger>
            <TabsTrigger value="rules">자동 분류 규칙</TabsTrigger>
            <TabsTrigger value="recurring">정기 항목</TabsTrigger>
          </TabsList>
          <TabsContent value="categories">분류 탭 내용</TabsContent>
          <TabsContent value="rules">규칙 탭 내용</TabsContent>
          <TabsContent value="recurring">정기 항목 탭 내용</TabsContent>
        </Tabs>
      </Spec>

      <Spec id="badge" title="배지·칩" note="누르지 않는 표시용. 누르는 건 Button/Segmented">
        <div className="flex flex-wrap items-center gap-2">
          <NatureChip nature="saving" />
          <NatureChip nature="fixed" />
          <NatureChip nature="variable" />
          <NatureChip nature="income" />
          <MemberBadge name="철수" primary />
          <MemberBadge name="영희" />
          <RecurringStatusChip status="paid" />
          <RecurringStatusChip status="amount_diff" />
          <RecurringStatusChip status="missed" />
          <RecurringStatusChip status="pending" />
          <RecurringStatusChip status="skipped" />
          <Badge variant="signal">분류 필요</Badge>
          <Badge variant="alert">45,000 초과</Badge>
          <Badge variant="muted">(나감)</Badge>
          <Button size="sm" variant="outline" className="rounded-full">
            모아보기 칩 (pill은 여기만)
          </Button>
        </div>
      </Spec>

      <Spec id="numbers" title="숫자 조각" note="kit.tsx — 계산은 서버, 화면은 표시만">
        <p className="mb-2 text-[13px] text-mut">KpiRow — 5칸(연간). 모바일 2칸에서는 마지막 칸이 두 칸 폭</p>
        <KpiRow
          items={[
            { label: "수입", value: man(62_400_000) },
            { label: "저축성지출", value: man(12_000_000) },
            { label: "소비성지출", value: man(39_600_000), tone: "red" },
            { label: "잔액", value: man(10_800_000) },
            { label: "목표 달성", value: "7/12개월" },
          ]}
        />
        <p className="mb-2 text-[13px] text-mut">한 달 요약(월간·내역 위): KpiSummary — 수입 = 지출(고정 + 변동) + 모은 돈(저축성 + 잔액)</p>
        <KpiSummary
          k={{
            income: 5_200_000,
            consumption: 3_300_000,
            fixed: 1_430_000,
            variable: 1_870_000,
            saving: 1_000_000,
            kept: 1_900_000,
            balance: 900_000,
            settlement: 100_000,
            realIncome: 5_100_000,
            realConsumption: 3_200_000,
          }}
          incomeSources={[
            { label: "급여", amount: 5_000_000, settlement: false },
            { label: "기타 수입", amount: 100_000, settlement: false },
            { label: "정산·분담", amount: 100_000, settlement: true },
          ]}
          goal={{ amount: 2_500_000, met: false }}
        />
        <div className="grid gap-8 md:grid-cols-2">
          <BarList
            format={man}
            rows={[
              { label: "식비", amount: 620_000 },
              { label: "생활용품", amount: 310_000 },
              { label: "교통", amount: 140_000 },
              { label: "아주 긴 결제수단 이름(누르거나 올리면 전체)", amount: 90_000 },
            ]}
          />
          <div className="grid gap-3">
            <div>
              <span className="text-[13px] text-mut">예산 대비 82% — 검정</span>
              <Meter ratio={0.82} />
            </div>
            <div>
              <span className="text-[13px] text-mut">예산 대비 115% — 넘으면 빨강</span>
              <Meter ratio={1.15} />
            </div>
            <div>
              <span className="text-[13px] text-mut">달력 범례(CalendarLegend)</span>
              <CalendarLegend />
            </div>
          </div>
        </div>
      </Spec>

      <Spec id="rows" title="목록 줄" note="칩·배지는 글 흐름 안에 넣지 않고 같은 폭의 고정 칸에 — 위아래 줄의 칩이 한 줄로 선다">
        <p className="mb-2 text-[13px] text-mut">내역 줄(ledgerRowCols): [시간] [사람·그룹 화면만] 내용(아래: 분류 · 결제수단) [구분] 금액 — 좁으면 시간 칸을 뺀다</p>
        <div className="mb-8">
          {GUIDE_ROWS.map((r) => (
            <div key={r.desc} className={cn("grid min-h-11 items-center gap-2.5 border-b border-grey py-2", ledgerRowCols(true))}>
              <span className="num hidden text-[13px] text-mut sm:block">{r.time}</span>
              <span className="flex">
                <MemberBadge name={r.who} primary={r.who === "철수"} />
              </span>
              <span className="min-w-0">
                <b className="block truncate font-medium">{r.desc}</b>
                <small className="block truncate text-xs text-mut">{r.meta}</small>
              </span>
              <span className="flex justify-end">
                <NatureChip nature={r.nature} />
              </span>
              <b className={cn("num text-right", r.nature === "variable" && "text-signal")}>−{won(r.amount)}</b>
            </div>
          ))}
        </div>
        <p className="mb-2 text-[13px] text-mut">
          출금 확인 줄(RecurringLine): 출금일 [사람] 이름(아래: 회차) [구분] 금액(아래: 예상과 차이) [상태] — 좁으면 상태 칩이 금액 아래로
        </p>
        <ul>
          {GUIDE_RECURRING.map((r) => (
            <RecurringLine key={r.itemId} row={r} memberName={r.mine ? "철수" : "영희"} />
          ))}
        </ul>
        <ul className="mt-3 grid gap-1 text-[13px] text-mut">
          <li>보조 정보(분류·결제수단·회차·차액·환불·할인)는 칩 뒤에 붙이지 않고 이름이나 금액 아래 작은 글씨로.</li>
          <li>구분 칩은 수입 줄에만 비워 두고, 칸 자체는 항상 남겨 정렬을 지킨다. 금액 빨강은 변동지출에만.</li>
          <li>상태 칩은 모두 같은 폭(5.4em). 미출금은 빨강 채움(위험), 금액 다름은 빨간 테두리.</li>
        </ul>
      </Spec>

      <Spec id="money" title="적자·비율 문구" note="음수를 '모았어요'로 읽히게 두지 않는다 · 비율에는 집계 기간을 붙인다">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>쓰지 않을 표시</TableHead>
              <TableHead>바꾼 표시</TableHead>
              <TableHead>부품</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell className="text-mut line-through">-86만원씩 모았어요</TableCell>
              <TableCell>{yearHeadline(2_400_000, -860_000)}</TableCell>
              <TableCell><code>yearHeadline()</code></TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="text-mut line-through">모은 돈 -236만원</TableCell>
              <TableCell>
                <KeptText kept={-2_360_000} />
              </TableCell>
              <TableCell><code>KeptText</code> · KpiSummary</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="text-mut line-through">남은 예산 -45,000</TableCell>
              <TableCell>
                <BudgetLeft budget={300_000} remaining={-45_000} />
              </TableCell>
              <TableCell><code>BudgetLeft</code></TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="text-mut line-through">+-86만원</TableCell>
              <TableCell className="num">{signedMan(-860_000)}</TableCell>
              <TableCell><code>signedMan()</code></TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="text-mut line-through">소비비율 15537%</TableCell>
              <TableCell>수입 대비 소비 <b className="num">{pct(155.37)}</b> + 집계 기간·안내</TableCell>
              <TableCell><code>pct()</code> · RateLine</TableCell>
            </TableRow>
          </TableBody>
        </Table>
        <p className="mt-6 mb-2 text-[13px] text-mut">RateLine — 보통 달</p>
        <RateLine period="12월 전체 집계" income={5_200_000} savingRate={0.365} consumptionRate={0.635}>
          <span>
            무지출 <b className="num">6일</b>
          </span>
        </RateLine>
        <p className="mt-6 mb-2 text-[13px] text-mut">RateLine — 월초, 급여 전(쓴 돈이 수입의 1.5배 넘음)</p>
        <RateLine period="12월 1~3일 집계(오늘까지)" income={20_000} savingRate={-154.37} consumptionRate={155.37} />
        <p className="mt-6 mb-2 text-[13px] text-mut">RateLine — 수입 없음</p>
        <RateLine period="12월 1~2일 집계(오늘까지)" income={0} savingRate={0} consumptionRate={0} />
        <p className="mt-6 mb-2 text-[13px] text-mut">KpiSummary — 적자 달(모은 돈 → 적자, 빼기 기호)</p>
        <KpiSummary
          k={{
            income: 3_000_000,
            consumption: 4_860_000,
            fixed: 1_430_000,
            variable: 3_430_000,
            saving: 500_000,
            kept: -1_860_000,
            balance: -2_360_000,
            settlement: 0,
            realIncome: 3_000_000,
            realConsumption: 4_860_000,
          }}
          incomeSources={[{ label: "급여", amount: 3_000_000, settlement: false }]}
          goal={{ amount: 2_500_000, met: false }}
        />
      </Spec>

      <Spec id="table" title="표" note="숫자 열은 오른쪽 정렬 + .num">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>날짜</TableHead>
              <TableHead>내용</TableHead>
              <TableHead>구분</TableHead>
              <TableHead className="text-right">금액</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell className="num">12-09</TableCell>
              <TableCell>점심</TableCell>
              <TableCell>
                <NatureChip nature="variable" />
              </TableCell>
              <TableCell className="num text-right">{won(12_000)}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="num">12-05</TableCell>
              <TableCell>관리비</TableCell>
              <TableCell>
                <NatureChip nature="fixed" />
              </TableCell>
              <TableCell className="num text-right">{won(184_000)}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </Spec>

      <Spec id="state" title="상태" note="문구는 04_화면설계서.md 8절">
        <div className="grid gap-4">
          <Notice>합류 전 내역은 공유되지 않아요. 필요하면 설정에서 골라 반영할 수 있어요.</Notice>
          <Notice tone="signal">
            <span>연결 안 된 내 분류가 2개 있어요.</span>
            <a href="#" className="font-bold underline">
              연결하기
            </a>
          </Notice>
          <EmptyState action={<Button variant="outline">엑셀 가져오기</Button>}>이 달에 해당하는 내역이 없어요.</EmptyState>
          <LoadingState />
          <div>
            <Button variant="outline" onClick={() => toast("고쳤어요.")}>
              토스트 띄우기
            </Button>
            <p className="mt-2 text-[13px] text-mut">끝난 동작의 결과 한 줄. 화면 아래 가운데, 3초 뒤 사라지고 누르면 바로 닫혀요.</p>
          </div>
        </div>
      </Spec>

      <Spec id="confirm" title="확인창" note="되돌리기 어려운 동작 전에만. 브라우저 confirm()/alert() 금지">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" onClick={() => setConfirmOpen(true)}>
            반영 확인 열기
          </Button>
          <Button variant="destructive" onClick={() => setDeleteOpen(true)}>
            삭제 확인 열기
          </Button>
          {result && <span className="text-sm text-mut">→ {result}</span>}
        </div>
        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="가져온 내역을 반영할까요?"
          description="추가 42건, 중복 3건은 건너뛰어요."
          confirmLabel="반영"
          onConfirm={() => setResult("반영함")}
        />
        <ConfirmDialog
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          title="식비 분류를 지울까요?"
          description="이 분류의 내역 12건은 미분류가 돼요. 되돌릴 수 없어요."
          confirmLabel="삭제"
          destructive
          onConfirm={() => setResult("삭제함")}
        />
        <Code>{`<ConfirmDialog open={open} onOpenChange={setOpen}
  title="식비 분류를 지울까요?" description="되돌릴 수 없어요."
  confirmLabel="삭제" destructive onConfirm={remove} />`}</Code>
      </Spec>
      </div>
    </>
  );
}
