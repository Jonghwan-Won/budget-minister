"use client";

import { useState } from "react";
import { BarList, KpiRow, KpiSummary, MemberBadge, Meter, NatureChip, SectionTitle, SharedMark } from "@/components/kit";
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
import { man, won } from "@/lib/money";

// 공통 UI 살아 있는 견본. 규칙 설명은 frontend/UI_GUIDE.md, 여기서는 실제 모양을 확인한다.
// 새 공통 부품을 만들거나 바꾸면 이 화면에도 견본을 추가한다.

const COLORS = [
  ["--bg", "bg-background", "바탕"],
  ["--ink", "bg-ink", "글자·괘선·저축성·주 버튼"],
  ["--mut", "bg-mut", "보조 글자"],
  ["--soft", "bg-soft", "칸 배경·hover"],
  ["--red", "bg-signal", "변동지출·초과·포커스·강조"],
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

function Spec({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="mb-12">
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
    <div className="band">
      <header className="mb-10 border-t-[10px] border-line pt-4">
        <h1 className="m-0 text-[clamp(30px,5vw,48px)] leading-[1.05] font-black tracking-tight">UI 가이드</h1>
        <p className="text-mut">
          공통 부품과 화면 규칙의 견본. 규칙 전문은 <code>frontend/UI_GUIDE.md</code>. 개발 중에만 열린다.
        </p>
      </header>

      <Spec title="색상 토큰" note="컴포넌트에 hex를 직접 쓰지 않는다 — 토큰 유틸만">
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

      <Spec title="글자" note="본문 Noto Sans KR · 숫자 Archivo(.num)">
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

      <Spec title="Button" note="최소 높이 44px · 2px 테두리 · 모서리 0">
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

      <Spec title="입력" note="Field = 이름 + 칸 + 도움말/오류">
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

      <Spec title="고르기" note="값 하나 고르기 2–4개 = Segmented · 5~20개 = Select · 긴 목록 = Combobox(초성 검색) · 내용 전환 = Tabs">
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

      <Spec title="배지·칩" note="누르지 않는 표시용. 누르는 건 Button/Segmented">
        <div className="flex flex-wrap items-center gap-2">
          <NatureChip nature="saving" />
          <NatureChip nature="fixed" />
          <NatureChip nature="variable" />
          <NatureChip nature="income" />
          <MemberBadge name="철수" primary />
          <MemberBadge name="영희" />
          <SharedMark shared />
          <SharedMark shared={false} />
          <Badge variant="signal">초과</Badge>
          <Badge variant="muted">(나감)</Badge>
          <Button size="sm" variant="outline" className="rounded-full">
            모아보기 칩 (pill은 여기만)
          </Button>
        </div>
      </Spec>

      <Spec title="숫자 조각" note="kit.tsx — 계산은 서버, 화면은 표시만">
        <KpiRow
          cols={4}
          items={[
            { label: "수입", value: man(5_200_000) },
            { label: "고정", value: man(1_430_000) },
            { label: "변동", value: man(1_870_000), tone: "red" },
            { label: "모은 돈", value: man(1_900_000) },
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
            ]}
          />
          <div>
            <span className="text-[13px] text-mut">예산 대비 82%</span>
            <Meter ratio={0.82} />
          </div>
        </div>
      </Spec>

      <Spec title="표" note="숫자 열은 오른쪽 정렬 + .num">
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

      <Spec title="상태" note="문구는 04_화면설계서.md 8절">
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

      <Spec title="확인창" note="되돌리기 어려운 동작 전에만. 브라우저 confirm()/alert() 금지">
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
  );
}
