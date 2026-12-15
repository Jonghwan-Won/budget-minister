// 더미 기준 데이터. 백엔드 API가 생기면 이 폴더(src/mocks)는 지운다.
// 분류 체계·규칙·모아보기는 설계 seed(budget-minister-docs/seed/*.json)와 같다.
// 구조(02장 9절): 철수·영희가 각자 개인 가계부를 쓰고, 그룹 "우리집"에서 공유한 내역을 합산해 본다.
// 로그인한 사람은 철수로 고정한다.
import type { GroupType, Member, Nature, RecurringItem, SavedView } from "@/api/types";

/** 데모의 "오늘": 한 해 전체를 다 보여 주려고 연말로 둔다 */
export const TODAY = "2026-12-31";

export const USERS = {
  cs: { id: "u-cs", name: "철수", email: "chulsoo@example.com" },
  yh: { id: "u-yh", name: "영희", email: "younghee@example.com" },
} as const;
export type UserId = (typeof USERS)[keyof typeof USERS]["id"];
export const ME: UserId = USERS.cs.id;

export const PERSONAL_LEDGERS: Record<UserId, { id: string; name: string; monthlySavingGoal: number }> = {
  "u-cs": { id: "p-cs", name: "철수의 가계부", monthlySavingGoal: 1_500_000 },
  "u-yh": { id: "p-yh", name: "영희의 가계부", monthlySavingGoal: 1_000_000 },
};

export const GROUP = { id: "g-home", name: "우리집", monthlySavingGoal: 2_500_000 };

/** 그룹 구성원(ledger_member). isMe는 api에서 채움 */
export const MEMBERS: Omit<Member, "isMe">[] = [
  { id: "m-cs", userId: "u-cs", displayName: "철수", color: "ink", role: "owner", included: true, shareByDefault: true, leftAt: null },
  { id: "m-yh", userId: "u-yh", displayName: "영희", color: "signal", role: "member", included: true, shareByDefault: true, leftAt: null },
];
export const memberOfUser = (userId: string) => MEMBERS.find((m) => m.userId === userId)!;

type SeedGroup = { name: string; type: GroupType; protected?: boolean; categories: [string, Nature][] };

const F = "fixed" as const;
const V = "variable" as const;

export const GROUPS: SeedGroup[] = [
  { name: "수입", type: "income", protected: true, categories: ["이월", "급여", "수당", "상여", "투자수익", "이자", "부수익", "처분소득", "기타 수입"].map((n) => [n, "income"]) },
  { name: "저축성지출", type: "saving", protected: true, categories: ["예/적금", "주택청약", "퇴직연금", "비상금", "투자", "기타 저축"].map((n) => [n, "saving"]) },
  { name: "식비", type: "consumption", categories: [["시장/마트", V], ["외식/배달", V], ["간식", V], ["술/회식", V], ["커피숍", V], ["기타 식비", V], ["집들이", V]] },
  { name: "주거비", type: "consumption", categories: [["재산세", F], ["월세", F], ["주담대 이자", F], ["주담대 원금", F], ["주담대 원리금", F], ["관리비", F], ["수도세", F], ["전기세", F], ["가스비", F], ["기타 주거비", V], ["렌탈료", F]] },
  { name: "생활용품비", type: "consumption", categories: [["가구/가전", V], ["주방/욕실", V], ["오피스/문구", V], ["멤버십", V], ["기타 생활용품", V], ["기타 잡지출", V]] },
  { name: "반려동물비", type: "consumption", categories: [["사료/간식", V], ["용품/장난감", V], ["병원/접종", V], ["미용", V], ["기타 반려동물", V]] },
  { name: "의류미용비", type: "consumption", categories: [["의류", V], ["패션잡화", V], ["세탁비", V], ["기타 의류", V], ["화장품", V], ["미용실", V], ["기타 미용", V]] },
  { name: "교육비", type: "consumption", categories: [["학교", V], ["학원", V], ["도서", V], ["강의", V], ["기타 교육", V]] },
  { name: "문화생활비", type: "consumption", categories: [["영화/관람", V], ["여가", V], ["여행", V], ["OTT", F], ["게임", V], ["기타 문화생활", V]] },
  { name: "의료비", type: "consumption", categories: [["병원", V], ["약국", V], ["영양제", V], ["보험료", F], ["기타 의료비", V]] },
  { name: "유류교통비", type: "consumption", categories: [["자동차보험", F], ["자동차할부", F], ["자동차세", F], ["유류비/충전비", V], ["수리비", V], ["톨비/하이패스", V], ["주차비", V], ["버스/지하철", V], ["택시", V], ["기차", V], ["항공", V], ["기타 교통", V]] },
  { name: "통신비", type: "consumption", categories: [["핸드폰", F], ["인터넷", F], ["IPTV", F], ["우편/택배", V], ["기타 통신", V]] },
  { name: "경조사회비", type: "consumption", categories: [["축의금", V], ["조의금", V], ["기부금", V], ["모임회비", V], ["선물", V], ["용돈", V], ["기타 경조사", V]] },
  { name: "기타", type: "consumption", categories: [["기타", V]] },
];

/** 기본 예산 이력: from null = 처음부터. 식비는 12월부터 올린 예시, 문화생활비는 11월만 특정 달 예산 예시 */
export const BUDGET_VERSIONS: Record<string, { from: string | null; amount: number }[]> = {
  식비: [{ from: null, amount: 900_000 }, { from: "2026-12", amount: 1_000_000 }],
  주거비: [{ from: null, amount: 2_300_000 }],
  생활용품비: [{ from: null, amount: 450_000 }],
  반려동물비: [{ from: null, amount: 0 }],
  의류미용비: [{ from: null, amount: 200_000 }],
  교육비: [{ from: null, amount: 50_000 }],
  문화생활비: [{ from: null, amount: 250_000 }],
  의료비: [{ from: null, amount: 250_000 }],
  유류교통비: [{ from: null, amount: 150_000 }],
  통신비: [{ from: null, amount: 170_000 }],
  경조사회비: [{ from: null, amount: 150_000 }],
  기타: [{ from: null, amount: 100_000 }],
};
export const BUDGET_OVERRIDES: Record<string, Record<string, number>> = {
  문화생활비: { "2026-11": 400_000 },
};

/** 개인 가계부에만 있는 소분류(기본 분류에 추가). 그룹에는 같은 이름이 없다 */
export const PERSONAL_EXTRA: Record<UserId, [string, string, Nature][]> = {
  "u-cs": [["식비", "편의점", "variable"]], // 연결 안 함 → 그룹 화면에서 "미분류" 예시
  "u-yh": [["식비", "카페", "variable"]], // 그룹 "식비 › 커피숍"에 직접 연결한 예시
};

/** 분류 연결 중 이름이 달라 직접 고른 것: [사용자, 내 대분류/소분류, 그룹 대분류/소분류]. 나머지는 이름이 같으면 자동 연결 */
export const MANUAL_MAP: [UserId, string, string][] = [["u-yh", "식비/카페", "식비/커피숍"]];

/** 개인 가계부 예산은 그룹 예산의 절반(1만원 단위)으로 둔다 */
export const personalBudgets = () =>
  Object.fromEntries(
    Object.entries(BUDGET_VERSIONS).map(([g, vs]) => [g, vs.map((v) => ({ ...v, amount: Math.round(v.amount / 2 / 10_000) * 10_000 }))]),
  ) as typeof BUDGET_VERSIONS;

export const MEMOS: Record<"me" | "group", Record<string, string>> = {
  group: {
    "2026-11": "축의금이 겹친 달. 배달을 줄이자고 했는데 주말마다 시켰다.",
    "2026-12": "",
  },
  me: {
    "2026-11": "노트북 할부 절반 넘음.",
    "2026-12": "",
  },
};

export const SAVED_VIEWS: SavedView[] = [
  { id: "", name: "전체" },
  { id: "fix", name: "고정지출", nature: "fixed" },
  { id: "tel", name: "통신비", filters: [["통신비", "*"]] },
  { id: "ins", name: "보험", filters: [["의료비", "보험료"], ["유류교통비", "자동차보험"]] },
  { id: "sub", name: "구독·OTT", filters: [["문화생활비", "OTT"], ["생활용품비", "멤버십"]] },
  { id: "house", name: "주거비", filters: [["주거비", "*"]] },
  { id: "food", name: "식비", filters: [["식비", "*"]] },
  { id: "save", name: "저축", nature: "saving" },
  { id: "inc", name: "수입", nature: "income" },
];

type SeedRecurring = Omit<RecurringItem, "memberId" | "mine"> & { ownerId: UserId };
const rec = (
  id: string,
  ownerId: UserId,
  name: string,
  groupName: string,
  categoryName: string,
  nature: "fixed" | "saving",
  expectedAmount: number,
  dayOfMonth: number,
  keywords: string[],
  opts: Partial<Pick<RecurringItem, "startMonth" | "endMonth" | "totalInstallments" | "shared">> = {},
): SeedRecurring => ({
  id,
  ownerId,
  name,
  groupName,
  categoryName,
  nature,
  expectedAmount,
  cycle: "monthly",
  dayOfMonth,
  keywords,
  startMonth: opts.startMonth ?? "2025-03",
  endMonth: opts.endMonth ?? null,
  totalInstallments: opts.totalInstallments ?? null,
  isActive: true,
  shared: opts.shared ?? true,
});

export const RECURRING_ITEMS: SeedRecurring[] = [
  rec("r1", "u-cs", "주택담보대출 원리금", "주거비", "주담대 원리금", "fixed", 1_850_000, 1, ["주택담보대출"]),
  rec("r2", "u-cs", "아파트 관리비", "주거비", "관리비", "fixed", 220_000, 5, ["관리비"]),
  rec("r3", "u-yh", "도시가스", "주거비", "가스비", "fixed", 100_000, 5, ["도시가스"]),
  rec("r4", "u-cs", "종합보험", "의료비", "보험료", "fixed", 67_000, 10, ["종합보험"]),
  rec("r5", "u-yh", "실손보험", "의료비", "보험료", "fixed", 52_000, 10, ["실손보험"]),
  rec("r6", "u-yh", "정수기 렌탈", "주거비", "렌탈료", "fixed", 29_900, 10, ["정수기"]),
  rec("r7", "u-cs", "노트북 할부", "생활용품비", "가구/가전", "fixed", 150_000, 12, ["노트북 할부"], { startMonth: "2026-06", endMonth: "2027-03", totalInstallments: 10 }),
  rec("r8", "u-cs", "SKT", "통신비", "핸드폰", "fixed", 65_000, 15, ["SKT"]),
  rec("r9", "u-yh", "KT", "통신비", "핸드폰", "fixed", 58_000, 15, ["KT"]),
  rec("r10", "u-cs", "인터넷+IPTV", "통신비", "인터넷", "fixed", 38_500, 15, ["인터넷"]),
  rec("r11", "u-yh", "넷플릭스", "문화생활비", "OTT", "fixed", 17_000, 17, ["넷플릭스"], { shared: false }), // 그룹에 안 보이는 항목 예시
  rec("r12", "u-cs", "적금", "저축성지출", "예/적금", "saving", 1_000_000, 26, ["적금"]),
  rec("r13", "u-cs", "주택청약", "저축성지출", "주택청약", "saving", 100_000, 26, ["청약"]),
  rec("r14", "u-yh", "주택청약", "저축성지출", "주택청약", "saving", 100_000, 26, ["청약"]),
  rec("r15", "u-yh", "파킹통장", "저축성지출", "비상금", "saving", 300_000, 26, ["파킹통장"]),
];

export const PAY: Record<UserId, { card: string; account: string }> = {
  "u-cs": { card: "현대카드", account: "KB 입출금통장" },
  "u-yh": { card: "국민카드", account: "카카오페이" },
};
