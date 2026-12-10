// 더미 내역: 2026-11-01 ~ 2026-12-09 (오늘). 프로토타입 샘플 생성기를 줄여서 옮김. 매번 같은 결과(고정 시드).
// 내역은 주인의 개인 가계부에만 있다. sharedGroupId가 있으면 그룹 "우리집"에 공유된 것(02장 9.4).
import type { Nature, TxKind } from "@/api/types";
import { GROUP, GROUPS, PAY, PERSONAL_EXTRA, TODAY, type UserId } from "./seed";

/** 저장 형태(백엔드 transactions 테이블에 해당). 화면용 Transaction은 api.ts에서 만든다 */
export interface MockTx {
  id: string;
  ownerId: UserId;
  sharedGroupId: string | null;
  date: string;
  time: string;
  kind: TxKind;
  nature: Nature | null;
  category: { groupName: string; name: string } | null; // 주인의 개인 분류
  excludeReason: string | null;
  description: string;
  amount: number;
  discount: number;
  paymentMethod: string;
  source: "manual" | "import";
}

function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pad = (n: number) => String(n).padStart(2, "0");

const SHOPS: [string, string, string, number, number][] = [
  ["식비", "시장/마트", "이마트", 30_000, 140_000],
  ["식비", "시장/마트", "컬리", 25_000, 80_000],
  ["식비", "외식/배달", "배달의민족", 18_000, 38_000],
  ["식비", "외식/배달", "동네 식당", 9_000, 30_000],
  ["식비", "외식/배달", "동네 식당", 9_000, 30_000],
  ["식비", "커피숍", "스타벅스", 4_500, 13_000],
  ["식비", "커피숍", "메가커피", 2_000, 6_000],
  ["식비", "간식", "편의점", 2_000, 9_000],
  ["유류교통비", "버스/지하철", "지하철/버스", 1_550, 3_000],
  ["유류교통비", "택시", "카카오T", 8_000, 22_000],
  ["생활용품비", "기타 생활용품", "쿠팡", 12_000, 70_000],
  ["생활용품비", "주방/욕실", "다이소", 3_000, 20_000],
  ["문화생활비", "영화/관람", "CGV", 14_000, 30_000],
  ["의류미용비", "의류", "무신사", 40_000, 150_000],
  ["의료비", "약국", "약국", 3_000, 15_000],
];

const natureOf = (owner: UserId, group: string, category: string): Nature => {
  const extra = PERSONAL_EXTRA[owner].find(([g, c]) => g === group && c === category);
  if (extra) return extra[2];
  const g = GROUPS.find((x) => x.name === group);
  return g?.categories.find(([n]) => n === category)?.[1] ?? "variable";
};

/** 개인 분류가 기본과 다른 경우: 철수는 편의점 간식을 "식비 › 편의점", 영희는 커피숍을 "식비 › 카페"로 쓴다 */
const personalCategory = (owner: UserId, group: string, category: string): [string, string] => {
  if (owner === "u-cs" && group === "식비" && category === "간식") return ["식비", "편의점"];
  if (owner === "u-yh" && group === "식비" && category === "커피숍") return ["식비", "카페"];
  return [group, category];
};

function build(): MockTx[] {
  const r = rng(7);
  const out: MockTx[] = [];
  let seq = 0;

  const add = (
    owner: UserId,
    date: string,
    time: string,
    group: string | null,
    category: string | null,
    description: string,
    amount: number,
    pay: string,
    opts: { kind?: TxKind; nature?: Nature | null; exclude?: string; discount?: number; shared?: boolean } = {},
  ) => {
    const kind: TxKind = opts.kind ?? (group === "수입" ? "income" : "expense");
    const [pg, pc] = group && category ? personalCategory(owner, group, category) : [null, null];
    out.push({
      id: `t${++seq}`,
      ownerId: owner,
      sharedGroupId: kind !== "hidden" && (opts.shared ?? true) ? GROUP.id : null,
      date,
      time,
      kind,
      nature: kind === "transfer" || kind === "hidden" ? null : (opts.nature ?? natureOf(owner, pg!, pc!)),
      category: pg && pc ? { groupName: pg, name: pc } : null,
      excludeReason: opts.exclude ?? null,
      description,
      amount: Math.round(amount / 10) * 10,
      discount: opts.discount ?? 0,
      paymentMethod: pay,
      source: "import",
    });
  };

  const cs = PAY["u-cs"];
  const yh = PAY["u-yh"];

  for (const dt = new Date(2026, 10, 1); ; dt.setDate(dt.getDate() + 1)) {
    const d = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
    if (d > TODAY) break;
    const mo = dt.getMonth() + 1;
    const day = dt.getDate();
    const weekend = dt.getDay() % 6 === 0;
    const nov = mo === 11;

    // 고정·정기
    if (day === 1) add("u-cs", d, "08:00:12", "주거비", "주담대 원리금", "주택담보대출 원리금", 1_850_000, cs.account);
    if (day === 2) {
      add("u-yh", d, "20:10:02", null, null, "철수에게 생활비", 500_000, yh.account, { kind: "transfer", exclude: "구성원 간 이체" });
      add("u-cs", d, "20:10:02", null, null, "영희 생활비", 500_000, cs.account, { kind: "transfer", exclude: "구성원 간 이체" });
      if (!nov) add("u-cs", d, "02:11:30", "수입", "이자", "예금이자", 15_300, cs.account);
    }
    if (day === 5) {
      add("u-cs", d, "08:00:05", "주거비", "관리비", "아파트관리비", nov ? 221_000 : 245_000, cs.account);
      add("u-yh", d, "08:01:30", "주거비", "가스비", "도시가스", nov ? 86_000 : 104_000, yh.card);
    }
    if (nov && day === 10) {
      add("u-cs", d, "07:00:00", "의료비", "보험료", "종합보험", 67_000, cs.account);
      add("u-yh", d, "07:00:00", "의료비", "보험료", "실손보험", 52_000, yh.card);
      add("u-yh", d, "07:10:00", "주거비", "렌탈료", "정수기 렌탈", 29_900, yh.card);
    }
    if (nov && day === 12) add("u-cs", d, "10:00:00", "생활용품비", "가구/가전", "노트북 할부 (6/10)", 150_000, cs.card, { nature: "fixed" });
    if (nov && day === 14) add("u-cs", d, "19:20:10", null, null, "현대카드 결제대금", 1_243_000, cs.account, { kind: "transfer", exclude: "카드대금(이중 집계)" });
    if (nov && day === 15) {
      add("u-cs", d, "06:00:00", "통신비", "핸드폰", "SKT", 65_000, cs.card);
      add("u-cs", d, "06:05:00", "통신비", "인터넷", "인터넷+IPTV", 38_500, cs.card);
      // 영희 KT는 11월에 빠짐 → 정기 항목 '미출금' 예시
    }
    if (nov && day === 17) add("u-yh", d, "12:00:00", "문화생활비", "OTT", "넷플릭스", 17_000, yh.card, { shared: false });
    if (nov && day === 19) add("u-cs", d, "19:49:22", "의료비", "보험료", "DB손해보험 운전자보험", 37_000, cs.account); // 정기 항목 미등록 예시
    if (nov && day === 22) add("u-cs", d, "11:00:00", "경조사회비", "축의금", "친구 결혼식 축의금", 100_000, cs.account, { shared: false }); // 그룹에 반영 안 한 예시
    if (nov && day === 25) {
      add("u-cs", d, "09:00:00", "수입", "급여", "급여", 4_200_000, cs.account);
      add("u-yh", d, "09:05:00", "수입", "급여", "급여", 3_600_000, yh.account);
    }
    if (nov && day === 26) {
      add("u-cs", d, "09:30:00", "저축성지출", "예/적금", "적금 납입", 1_000_000, cs.account);
      add("u-cs", d, "09:31:00", "저축성지출", "주택청약", "주택청약", 100_000, cs.account);
      add("u-yh", d, "09:30:00", "저축성지출", "주택청약", "주택청약", 100_000, yh.account);
      add("u-yh", d, "09:40:00", "저축성지출", "비상금", "파킹통장", 300_000, yh.account);
    }
    if (d === "2026-12-08") add("u-cs", d, "09:12:44", "생활용품비", "기타 생활용품", "쿠팡", -12_900, cs.card); // 환불

    // 변동 (사람마다 하루 0~3건). 영희 의류는 그룹에 반영하지 않음(개인만)
    for (const m of ["u-cs", "u-yh"] as const) {
      const n = Math.floor(r() * (weekend ? 4 : 2.6));
      for (let i = 0; i < n; i++) {
        const [g, c, desc, lo, hi] = SHOPS[Math.floor(r() * SHOPS.length)];
        const amt = lo + r() * (hi - lo);
        const disc = c === "커피숍" && r() < 0.4 ? Math.round((amt * 0.1) / 10) * 10 : 0;
        const time = `${pad(8 + Math.floor(r() * 14))}:${pad(Math.floor(r() * 60))}:${pad(Math.floor(r() * 60))}`;
        const pay = m === "u-yh" && r() < 0.4 ? yh.account : PAY[m].card;
        add(m, d, time, g, c, desc, amt - disc, pay, { discount: disc, shared: !(m === "u-yh" && g === "의류미용비") });
      }
    }
  }
  return out;
}

export const TRANSACTIONS: MockTx[] = build();
