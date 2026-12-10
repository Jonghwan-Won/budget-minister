"use client";

import { useState } from "react";
import { MemberBadge, SectionTitle } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { man } from "@/lib/money";
import { cn } from "@/lib/utils";
import { getCategoryMap, getGroupCategoryOptions, getMe } from "@/mocks/api";

const NONE = "none";

// SCR-60 설정 · SCR-62 분류 연결 (04_화면설계서.md 6-1절). 더미 화면이라 바꾼 값은 저장되지 않는다.
export function SettingsView() {
  const me = getMe();
  const group = me.group;
  const myMember = group?.members.find((m) => m.isMe);
  const isOwner = group?.myRole === "owner";

  return (
    <div className="band grid gap-10">
      <p className="text-[13px] text-mut">더미 화면이에요. 바꾼 값은 저장되지 않아요.</p>

      <section>
        <SectionTitle>내 가계부</SectionTitle>
        <dl className="grid max-w-[520px] grid-cols-[9em_minmax(0,1fr)] gap-y-2 text-sm">
          <dt className="text-mut">이름</dt>
          <dd>{me.ledger.name}</dd>
          <dt className="text-mut">계정</dt>
          <dd>
            {me.user.name} · {me.user.email}
          </dd>
          <dt className="text-mut">월 목표 저축액</dt>
          <dd className="num">{man(me.ledger.monthlySavingGoal)}</dd>
        </dl>
      </section>

      {group ? (
        <section>
          <SectionTitle note={isOwner ? "내가 그룹장" : undefined}>그룹 · {group.name}</SectionTitle>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>호칭</TableHead>
                <TableHead>역할</TableHead>
                <TableHead>합산 포함</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {group.members.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <MemberBadge name={m.displayName} primary={m.isMe} />
                      {(m.isMe || isOwner) && (
                        <Input aria-label={`${m.displayName} 호칭`} defaultValue={m.displayName} className="w-32" />
                      )}
                      {m.leftAt && <span className="text-[13px] text-mut">(나감)</span>}
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">{m.role === "owner" ? "그룹장" : "구성원"}</TableCell>
                  <TableCell>
                    <label className="flex min-h-11 items-center gap-2 text-sm">
                      <Checkbox defaultChecked={m.included} disabled={!isOwner} aria-label={`${m.displayName} 합산 포함`} />
                      {isOwner ? "포함" : m.included ? "포함" : "제외"}
                    </label>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="mt-2 text-[13px] text-mut">합산 포함을 끄면 그 사람 내역이 모든 구성원의 그룹 화면 합계에서 빠져요. 데이터는 지우지 않아요. (그룹장만, 2차)</p>

          <div className="mt-5 flex flex-wrap items-end gap-2">
            <Input placeholder="호칭" aria-label="초대할 사람 호칭" className="w-32" />
            <Input type="email" placeholder="Google 이메일" aria-label="초대할 사람 이메일" className="w-64" />
            <Button disabled>초대</Button>
          </div>

          <div className="mt-6 border-t-2 border-line pt-3">
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <Checkbox defaultChecked={myMember?.shareByDefault} aria-label="새 내역 그룹에 반영 기본값" />새 내역을 {group.name}에 반영(입력·가져오기 기본값)
            </label>
            <p className="text-[13px] text-mut">합류 전 내역은 공유되지 않아요. 지난 내역은 내역 화면에서 골라 반영할 수 있어요.</p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3 border-t-2 border-line pt-3">
            <Button variant="outline" disabled>
              그룹 나가기 (2차)
            </Button>
            <span className="text-[13px] text-mut">나가도 내 가계부와 내역은 그대로예요. 공유했던 지난 내역은 &ldquo;(나감)&rdquo;으로 그룹 합계에 남아요.</span>
          </div>
        </section>
      ) : (
        <section>
          <SectionTitle>그룹</SectionTitle>
          <p className="mb-3 text-sm">함께 볼 사람이 있나요? 그룹 가계부를 만들고 초대하면 공유한 내역을 합쳐서 볼 수 있어요.</p>
          <Button disabled>그룹 가계부 만들기</Button>
        </section>
      )}

      {group && <CategoryMapping groupName={group.name} />}

      <div className="grid gap-8 md:grid-cols-2">
        {(
          [
            ["로그인한 기기", "FR-AUTH-07"],
            ["허용 목록 (관리자)", "FR-AUTH-06"],
            ["데이터 내보내기", "FR-DATA-01"],
          ] as const
        ).map(([title, ref]) => (
          <section key={title}>
            <SectionTitle>{title}</SectionTitle>
            <div className="grid min-h-[120px] place-items-center bg-soft p-4 text-center text-sm text-mut">준비 중 · {ref}</div>
          </section>
        ))}
      </div>
    </div>
  );
}

/** SCR-62 분류 연결: 내 소분류 → 그룹 소분류. 비우면 그룹에서 "미분류" */
function CategoryMapping({ groupName }: { groupName: string }) {
  const options = getGroupCategoryOptions();
  const [rows, setRows] = useState(getCategoryMap);
  const [onlyUnmapped, setOnlyUnmapped] = useState(true);
  const unmapped = rows.filter((r) => r.groupCategoryId === null).length;
  const visible = onlyUnmapped ? rows.filter((r) => r.groupCategoryId === null || !r.autoMatched) : rows;

  return (
    <section id="mapping">
      <SectionTitle note={`연결 안 됨 ${unmapped}개`}>분류 연결 · 내 분류 → {groupName} 분류</SectionTitle>
      <p className="mb-3 text-[13px] text-mut">
        이름이 같은 분류는 자동으로 연결돼요. 연결 안 된 분류로 공유한 내역은 그룹에서 &ldquo;미분류&rdquo;로 보여요. 바꾸면 지난 내역까지 바로 반영돼요.
      </p>
      <label className="mb-2 flex min-h-11 items-center gap-2 text-sm">
        <Checkbox checked={onlyUnmapped} onCheckedChange={(v) => setOnlyUnmapped(v === true)} aria-label="직접 고를 것만 보기" />
        연결 안 됐거나 직접 고른 것만 보기
      </label>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>내 분류</TableHead>
            <TableHead>{groupName} 분류</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {visible.map((r) => (
            <TableRow key={r.personalCategoryId}>
              <TableCell className={cn(r.groupCategoryId === null && "font-bold text-signal")}>
                {r.personalGroupName} › {r.personalCategoryName}
              </TableCell>
              <TableCell>
                <Select
                  value={r.groupCategoryId ?? NONE}
                  onValueChange={(v) =>
                    setRows((rs) =>
                      rs.map((x) =>
                        x.personalCategoryId === r.personalCategoryId ? { ...x, groupCategoryId: v === NONE ? null : v, autoMatched: false } : x,
                      ),
                    )
                  }
                >
                  <SelectTrigger aria-label={`${r.personalCategoryName} 연결`} className="w-64">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>미분류 (연결 안 함)</SelectItem>
                    {options.map((o) => (
                      <SelectItem key={o.id} value={o.id}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {r.autoMatched && <span className="ml-2 text-[11px] text-mut">이름 같아 자동</span>}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {visible.length === 0 && <p className="py-4 text-sm text-mut">모두 이름이 같아 자동으로 연결됐어요.</p>}
    </section>
  );
}
