// 더미 기준 데이터. 백엔드 API가 생기면 이 폴더(src/mocks)는 지운다.
// 분류 체계·규칙·모아보기는 설계 seed(budget-minister-docs/seed/*.json)와 같다.
import type { GroupType, Member, Nature, RecurringItem, SavedView } from "@/api/types";

export const TODAY = "2026-12-09";
export const MONTHLY_GOAL = 2_500_000;

export const MEMBERS: Member[] = [
  { id: "m-jh", displayName: "남편" },
  { id: "m-wf", displayName: "아내" },
];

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

export const MEMOS: Record<string, string> = {
  "2026-11": "축의금이 겹친 달. 배달을 줄이자고 했는데 주말마다 시켰다.",
  "2026-12": "",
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

export const RECURRING_ITEMS: RecurringItem[] = [
  { id: "r1", name: "주택담보대출 원리금", memberId: "m-jh", groupName: "주거비", categoryName: "주담대 원리금", nature: "fixed", expectedAmount: 1_850_000, cycle: "monthly", dayOfMonth: 1, keywords: ["주택담보대출"], startMonth: "2025-03", endMonth: null, totalInstallments: null, isActive: true },
  { id: "r2", name: "아파트 관리비", memberId: "m-jh", groupName: "주거비", categoryName: "관리비", nature: "fixed", expectedAmount: 220_000, cycle: "monthly", dayOfMonth: 5, keywords: ["관리비"], startMonth: "2025-03", endMonth: null, totalInstallments: null, isActive: true },
  { id: "r3", name: "도시가스", memberId: "m-wf", groupName: "주거비", categoryName: "가스비", nature: "fixed", expectedAmount: 100_000, cycle: "monthly", dayOfMonth: 5, keywords: ["도시가스"], startMonth: "2025-03", endMonth: null, totalInstallments: null, isActive: true },
  { id: "r4", name: "종합보험", memberId: "m-jh", groupName: "의료비", categoryName: "보험료", nature: "fixed", expectedAmount: 67_000, cycle: "monthly", dayOfMonth: 10, keywords: ["종합보험"], startMonth: "2025-03", endMonth: null, totalInstallments: null, isActive: true },
  { id: "r5", name: "실손보험", memberId: "m-wf", groupName: "의료비", categoryName: "보험료", nature: "fixed", expectedAmount: 52_000, cycle: "monthly", dayOfMonth: 10, keywords: ["실손보험"], startMonth: "2025-03", endMonth: null, totalInstallments: null, isActive: true },
  { id: "r6", name: "정수기 렌탈", memberId: "m-wf", groupName: "주거비", categoryName: "렌탈료", nature: "fixed", expectedAmount: 29_900, cycle: "monthly", dayOfMonth: 10, keywords: ["정수기"], startMonth: "2025-03", endMonth: null, totalInstallments: null, isActive: true },
  { id: "r7", name: "노트북 할부", memberId: "m-jh", groupName: "생활용품비", categoryName: "가구/가전", nature: "fixed", expectedAmount: 150_000, cycle: "monthly", dayOfMonth: 12, keywords: ["노트북 할부"], startMonth: "2026-06", endMonth: "2027-03", totalInstallments: 10, isActive: true },
  { id: "r8", name: "SKT", memberId: "m-jh", groupName: "통신비", categoryName: "핸드폰", nature: "fixed", expectedAmount: 65_000, cycle: "monthly", dayOfMonth: 15, keywords: ["SKT"], startMonth: "2025-03", endMonth: null, totalInstallments: null, isActive: true },
  { id: "r9", name: "KT", memberId: "m-wf", groupName: "통신비", categoryName: "핸드폰", nature: "fixed", expectedAmount: 58_000, cycle: "monthly", dayOfMonth: 15, keywords: ["KT"], startMonth: "2025-03", endMonth: null, totalInstallments: null, isActive: true },
  { id: "r10", name: "인터넷+IPTV", memberId: "m-jh", groupName: "통신비", categoryName: "인터넷", nature: "fixed", expectedAmount: 38_500, cycle: "monthly", dayOfMonth: 15, keywords: ["인터넷"], startMonth: "2025-03", endMonth: null, totalInstallments: null, isActive: true },
  { id: "r11", name: "넷플릭스", memberId: "m-wf", groupName: "문화생활비", categoryName: "OTT", nature: "fixed", expectedAmount: 17_000, cycle: "monthly", dayOfMonth: 17, keywords: ["넷플릭스"], startMonth: "2025-03", endMonth: null, totalInstallments: null, isActive: true },
  { id: "r12", name: "적금", memberId: "m-jh", groupName: "저축성지출", categoryName: "예/적금", nature: "saving", expectedAmount: 1_000_000, cycle: "monthly", dayOfMonth: 26, keywords: ["적금"], startMonth: "2025-03", endMonth: null, totalInstallments: null, isActive: true },
  { id: "r13", name: "주택청약(남편)", memberId: "m-jh", groupName: "저축성지출", categoryName: "주택청약", nature: "saving", expectedAmount: 100_000, cycle: "monthly", dayOfMonth: 26, keywords: ["청약"], startMonth: "2025-03", endMonth: null, totalInstallments: null, isActive: true },
  { id: "r14", name: "주택청약(아내)", memberId: "m-wf", groupName: "저축성지출", categoryName: "주택청약", nature: "saving", expectedAmount: 100_000, cycle: "monthly", dayOfMonth: 26, keywords: ["청약"], startMonth: "2025-03", endMonth: null, totalInstallments: null, isActive: true },
  { id: "r15", name: "파킹통장", memberId: "m-wf", groupName: "저축성지출", categoryName: "비상금", nature: "saving", expectedAmount: 300_000, cycle: "monthly", dayOfMonth: 26, keywords: ["파킹통장"], startMonth: "2025-03", endMonth: null, totalInstallments: null, isActive: true },
];

export const PAY = {
  "m-jh": { card: "현대카드", account: "KB 입출금통장" },
  "m-wf": { card: "국민카드", account: "카카오페이" },
} as const;
