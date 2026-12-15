"use client";

import { useState } from "react";
import type { ImportStatus } from "@/api/types";
import { NatureChip, SectionTitle } from "@/components/kit";
import { useLedgerScope } from "@/components/ledger-scope";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { CheckField } from "@/components/ui/field";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { IMPORT_LABEL } from "@/lib/labels";
import { won } from "@/lib/money";
import { cn } from "@/lib/utils";
import { getImportHistory, getImportPreviewSample, getMe, getMembers, getRules } from "@/mocks/api";

const STATUS_STYLE: Record<ImportStatus, string> = {
  new: "bg-ink text-background border-ink",
  changed: "border-signal text-signal",
  suspect: "border-signal text-signal",
  excluded: "border-dashed border-grey text-mut",
  duplicate: "border-grey text-mut",
};
const MATCH_LABEL = { contains: "포함", equals: "일치", prefix: "시작" } as const;

// SCR-50 엑셀 가져오기 (04_화면설계서.md 6절) — 검토 표는 08장 픽스처 A 예시
export function ImportView() {
  const { scope } = useLedgerScope();
  const me = getMe();
  const shareDefault = getMembers().find((m) => m.isMe)?.shareByDefault ?? false;
  const [share, setShare] = useState(shareDefault);
  const [tab, setTab] = useState<"all" | ImportStatus>("all");
  const [rows, setRows] = useState(getImportPreviewSample);
  const history = getImportHistory();
  const rules = getRules();
  const count = (s: ImportStatus) => rows.filter((r) => r.status === s).length;
  const visible = rows.filter((r) => (tab === "all" ? r.status !== "duplicate" : r.status === tab));
  const selected = rows.filter((r) => r.selected).length;

  return (
    <div className="band">
      {/* 단계 표시: 좁은 화면에서는 글자를 줄이고 낱말 단위로만 줄바꿈 */}
      <ol className="mb-5 grid list-none grid-cols-3 border-t-4 border-line p-0">
        {["파일 올리기", "자동 분류·검증", "반영"].map((s, i) => (
          <li key={s} className={cn("py-2.5 pr-2 text-[13px] leading-snug sm:pr-3 sm:text-base", i <= 1 ? "text-ink" : "text-mut")} aria-current={i === 1 ? "step" : undefined}>
            <b className="num block text-[22px] sm:text-[26px]">{i + 1}</b>
            {s}
          </li>
        ))}
      </ol>

      <p className="mb-4 text-sm">
        내 뱅크샐러드 파일을 올려 주세요. 가져온 내역은 항상 <b>내 가계부</b>에 저장돼요.
        {scope === "group" && <span className="text-mut"> (지금 그룹 화면을 보고 있어도 마찬가지예요)</span>}
      </p>
      <div className="mb-4 flex flex-wrap items-center gap-3.5 border-2 border-dashed border-line p-5">
        <span className="text-[13px] text-mut">
          뱅크샐러드에서 내보낸 .xlsx — “가계부 내역” 시트만 읽고 “뱅샐현황” 시트는 읽지 않아요. 파일은 이 브라우저 밖으로 나가지 않습니다.
        </span>
        <Button variant="outline" disabled>
          파일 선택 (준비 중)
        </Button>
      </div>
      <div className="mb-3 border-l-[6px] border-signal bg-soft px-3.5 py-2.5 text-sm">
        <b>뱅크샐러드_샘플.xlsx</b>에서 {rows.length}건을 읽어 <b>내 가계부</b>의 가져온 내역과 비교했어요. 넣을 것만 체크하세요.
      </div>

      <div className="my-3 flex flex-wrap gap-1.5">
        {(["all", "new", "changed", "suspect", "excluded", "duplicate"] as const).map((s) => (
          <Button key={s} size="sm" variant={tab === s ? "default" : "outline"} aria-pressed={tab === s} onClick={() => setTab(s)}>
            {s === "all" ? `전체 ${rows.length}` : `${IMPORT_LABEL[s]} ${count(s)}`}
          </Button>
        ))}
      </div>
      <div className="mb-2 flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => setRows((rs) => rs.map((r) => ({ ...r, selected: false })))}>
          모두 해제
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setRows((rs) => rs.map((r) => ({ ...r, selected: r.status !== "duplicate" && r.status !== "excluded" })))}
        >
          추천대로 선택
        </Button>
        {me.group && (
          <CheckField>
            <Checkbox checked={share} onCheckedChange={(v) => setShare(v === true)} aria-label="그룹에 반영" />
            이번에 가져온 내역 {me.group.name}에 반영
          </CheckField>
        )}
        <Button size="sm" disabled={!selected}>
          선택한 {selected}건 반영 (준비 중)
        </Button>
      </div>
      <div className="mb-8 overflow-x-auto">
        <Table className="text-[13px]">
          <TableHeader>
            <TableRow>
              <TableHead>넣기</TableHead>
              <TableHead>상태</TableHead>
              <TableHead>일시</TableHead>
              <TableHead>내용</TableHead>
              <TableHead className="text-right">금액</TableHead>
              <TableHead>뱅샐 분류 → 우리 분류</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.map((r) => (
              <TableRow key={r.index} className={cn(!r.selected && "opacity-45")}>
                <TableCell>
                  <Checkbox
                    checked={r.selected}
                    disabled={r.status === "duplicate"}
                    aria-label="넣기"
                    onCheckedChange={(v) => setRows((rs) => rs.map((x) => (x.index === r.index ? { ...x, selected: v === true } : x)))}
                  />
                </TableCell>
                <TableCell>
                  <span className={cn("inline-block border-2 px-1.5 py-px text-xs font-bold", STATUS_STYLE[r.status])}>{IMPORT_LABEL[r.status]}</span>
                </TableCell>
                <TableCell className="num">
                  {r.date.slice(5)} {r.time.slice(0, 5)}
                </TableCell>
                <TableCell>
                  {r.description}
                  {r.existingDescription && <div className="text-mut">기존: {r.existingDescription}</div>}
                  <div className="text-mut">{r.paymentMethod}</div>
                </TableCell>
                <TableCell className="num text-right">
                  {r.raw.raw > 0 ? "+" : ""}
                  {won(r.raw.raw)}
                </TableCell>
                <TableCell>
                  <s className="text-mut">
                    {r.raw.type}/{r.raw.cat}
                  </s>{" "}
                  →{" "}
                  {r.result.excludeReason ? (
                    <>
                      <b>제외</b> <span className="text-mut">{r.result.excludeReason}</span>
                    </>
                  ) : (
                    <>
                      {r.result.nature && <NatureChip nature={r.result.nature} />} {r.result.groupName} › {r.result.categoryName}{" "}
                      <span className="text-mut">{r.result.reason}</span>
                    </>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="grid gap-8 md:grid-cols-2">
        <section>
          <SectionTitle>가져오기 기록</SectionTitle>
          <ul>
            {history.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-grey py-2 text-sm">
                <span className="flex items-center gap-2">
                  {b.fileName} <span className="text-[13px] text-mut">{b.importedAt}</span>
                </span>
                <span className="text-[13px] text-mut">
                  추가 {b.added} · 숨김 {b.hidden} · 수정 {b.updated} · 중복 {b.skipped}
                </span>
                <Button variant="outline" size="sm" disabled>
                  되돌리기
                </Button>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <SectionTitle note="(위에서부터 먼저 적용)">분류 규칙</SectionTitle>
          <Table className="text-[13px]">
            <TableHeader>
              <TableRow>
                <TableHead>키워드</TableHead>
                <TableHead>매칭</TableHead>
                <TableHead>우리 분류</TableHead>
                <TableHead>구분</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rules.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="whitespace-pre">{r.keyword}</TableCell>
                  <TableCell>{MATCH_LABEL[r.matchType]}</TableCell>
                  <TableCell>
                    {r.groupName} › {r.categoryName}
                  </TableCell>
                  <TableCell>
                    <NatureChip nature={r.nature} />
                  </TableCell>
                  <TableCell className="text-mut">{r.isDefault ? "기본" : "사용자"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      </div>
    </div>
  );
}
