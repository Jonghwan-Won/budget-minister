"use client";

import { useState } from "react";
import { MemberBadge, NatureChip, SectionTitle } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { won } from "@/lib/money";
import { cn } from "@/lib/utils";
import { getCategoryGroups, getMembers, getRecurringItems } from "@/mocks/api";

const TYPE_TITLE = { income: "수입", saving: "저축성 지출", consumption: "소비성 지출 (고정·변동)" } as const;

// SCR-40 분류 / SCR-41 정기 항목 (04_화면설계서.md 5절, 5-1절)
export function CategoriesView() {
  const groups = getCategoryGroups();
  const items = getRecurringItems();
  const members = getMembers();
  const [selected, setSelected] = useState("식비");
  const group = groups.find((g) => g.id === selected) ?? groups[0];
  const memberName = (id: string) => members.find((m) => m.id === id)?.displayName ?? "";

  return (
    <div className="band">
      <Tabs defaultValue="categories">
        <TabsList className="mb-4">
          <TabsTrigger value="categories">분류</TabsTrigger>
          <TabsTrigger value="recurring">정기 항목</TabsTrigger>
        </TabsList>

        <TabsContent value="categories">
          <p className="mb-3 text-[13px] text-mut">이름을 바꾸면 지난 내역·분류 규칙·예산까지 함께 바뀌어요. (더미 화면 — 편집은 아직 동작하지 않아요)</p>
          <div className="grid gap-7 md:grid-cols-[260px_minmax(0,1fr)]">
            <div>
              {(["income", "saving", "consumption"] as const).map((type) => (
                <div key={type}>
                  <div className="mt-3.5 mb-1 text-[13px] text-mut first:mt-0">{TYPE_TITLE[type]}</div>
                  {groups
                    .filter((g) => g.type === type)
                    .map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        aria-pressed={g.id === group.id}
                        onClick={() => setSelected(g.id)}
                        className={cn(
                          "flex min-h-11 w-full items-center justify-between border-b border-grey px-3 text-left",
                          g.id === group.id && "bg-ink font-bold text-background",
                        )}
                      >
                        <span>{g.name}</span>
                        <span className="num opacity-60">{g.categories.length}</span>
                      </button>
                    ))}
                </div>
              ))}
            </div>

            <div>
              <div className="mb-3 flex flex-wrap items-center gap-2 border-t-4 border-line pt-3">
                <b className="text-xl">{group.name}</b>
                <span className="text-[13px] text-mut">내역 {group.count}건</span>
                {group.isProtected && <span className="text-[13px] text-mut">· 기본 항목(이름 변경·삭제 불가)</span>}
                {group.budget !== null && (
                  <span className="ml-auto text-[13px] text-mut">
                    월 예산 <b className="num text-base text-ink">{won(group.budget)}</b>
                  </span>
                )}
              </div>
              {group.budgetHistory.length > 1 && (
                <p className="mb-3 text-[13px] text-mut">
                  예산 이력:{" "}
                  {group.budgetHistory.map((h) => `${h.from ? `${h.from}부터` : "처음부터"} ${won(h.amount)}`).join(" → ")}
                </p>
              )}
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>소분류</TableHead>
                    <TableHead>구분</TableHead>
                    <TableHead className="text-right">내역</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {group.categories.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell>{c.name}</TableCell>
                      <TableCell>
                        <NatureChip nature={c.nature} />
                      </TableCell>
                      <TableCell className="num text-right">{c.count}건</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="recurring">
          <div className="mb-3 flex flex-wrap gap-2">
            <Button disabled>+ 정기 항목</Button>
            <Button variant="outline" disabled>
              후보에서 등록
            </Button>
          </div>
          <SectionTitle note={`${items.length}개`}>정기 항목</SectionTitle>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>출금일</TableHead>
                  <TableHead>사람</TableHead>
                  <TableHead>이름</TableHead>
                  <TableHead>분류</TableHead>
                  <TableHead className="text-right">예상 금액</TableHead>
                  <TableHead>기간</TableHead>
                  <TableHead>키워드</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((it) => (
                  <TableRow key={it.id}>
                    <TableCell className="num">{it.dayOfMonth}일</TableCell>
                    <TableCell>
                      <MemberBadge name={memberName(it.memberId)} primary={it.memberId === "m-jh"} />
                    </TableCell>
                    <TableCell>
                      {it.name} <NatureChip nature={it.nature} />
                    </TableCell>
                    <TableCell className="text-mut">
                      {it.groupName} › {it.categoryName}
                    </TableCell>
                    <TableCell className="num text-right">{won(it.expectedAmount)}</TableCell>
                    <TableCell className="num text-[13px]">
                      {it.startMonth}~{it.endMonth ?? ""}
                      {it.totalInstallments ? ` (${it.totalInstallments}회)` : ""}
                    </TableCell>
                    <TableCell className="text-[13px] text-mut">{it.keywords.join(", ")}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
