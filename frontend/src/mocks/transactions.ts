// 더미 내역: 2026-11-01 ~ 2026-12-09 (오늘). 프로토타입 샘플 생성기를 줄여서 옮김. 매번 같은 결과(고정 시드).
import type { Nature, Transaction, TxKind } from "@/api/types";
import { GROUPS, PAY, TODAY } from "./seed";

type MemberId = keyof typeof PAY;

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

const natureOf = (group: string, category: string): Nature => {
  const g = GROUPS.find((x) => x.name === group);
  return g?.categories.find(([n]) => n === category)?.[1] ?? "variable";
};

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

function build(): Transaction[] {
  const r = rng(7);
  const out: Transaction[] = [];
  let seq = 0;

  const add = (
    memberId: MemberId,
    date: string,
    time: string,
    group: string | null,
    category: string | null,
    description: string,
    amount: number,
    pay: string,
    opts: { kind?: TxKind; nature?: Nature | null; exclude?: string; discount?: number } = {},
  ) => {
    const kind: TxKind = opts.kind ?? (group === "수입" ? "income" : "expense");
    out.push({
      id: `t${++seq}`,
      memberId,
      date,
      time,
      kind,
      nature: kind === "transfer" || kind === "hidden" ? null : (opts.nature ?? natureOf(group!, category!)),
      category: group && category ? { id: `${group}/${category}`, name: category, groupName: group } : null,
      excludeReason: opts.exclude ?? null,
      description,
      amount: Math.round(amount / 10) * 10,
      discount: opts.discount ?? 0,
      paymentMethod: pay,
      source: "import",
    });
  };

  const jh = PAY["m-jh"];
  const wf = PAY["m-wf"];

  for (const dt = new Date(2026, 10, 1); ; dt.setDate(dt.getDate() + 1)) {
    const d = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
    if (d > TODAY) break;
    const mo = dt.getMonth() + 1;
    const day = dt.getDate();
    const weekend = dt.getDay() % 6 === 0;
    const nov = mo === 11;

    // 고정·정기
    if (day === 1) add("m-jh", d, "08:00:12", "주거비", "주담대 원리금", "주택담보대출 원리금", 1_850_000, jh.account);
    if (day === 2) {
      add("m-wf", d, "20:10:02", null, null, "남편에게 생활비", 500_000, wf.account, { kind: "transfer", exclude: "부부 간 이체" });
      add("m-jh", d, "20:10:02", null, null, "아내 생활비", 500_000, jh.account, { kind: "transfer", exclude: "부부 간 이체" });
      if (!nov) add("m-jh", d, "02:11:30", "수입", "이자", "예금이자", 15_300, jh.account);
    }
    if (day === 5) {
      add("m-jh", d, "08:00:05", "주거비", "관리비", "아파트관리비", nov ? 221_000 : 245_000, jh.account);
      add("m-wf", d, "08:01:30", "주거비", "가스비", "도시가스", nov ? 86_000 : 104_000, wf.card);
    }
    if (nov && day === 10) {
      add("m-jh", d, "07:00:00", "의료비", "보험료", "종합보험", 67_000, jh.account);
      add("m-wf", d, "07:00:00", "의료비", "보험료", "실손보험", 52_000, wf.card);
      add("m-wf", d, "07:10:00", "주거비", "렌탈료", "정수기 렌탈", 29_900, wf.card);
    }
    if (nov && day === 12) add("m-jh", d, "10:00:00", "생활용품비", "가구/가전", "노트북 할부 (6/10)", 150_000, jh.card, { nature: "fixed" });
    if (nov && day === 14) add("m-jh", d, "19:20:10", null, null, "현대카드 결제대금", 1_243_000, jh.account, { kind: "transfer", exclude: "카드대금(이중 집계)" });
    if (nov && day === 15) {
      add("m-jh", d, "06:00:00", "통신비", "핸드폰", "SKT", 65_000, jh.card);
      add("m-jh", d, "06:05:00", "통신비", "인터넷", "인터넷+IPTV", 38_500, jh.card);
      // 아내 KT는 11월에 빠짐 → 정기 항목 '미출금' 예시
    }
    if (nov && day === 17) add("m-wf", d, "12:00:00", "문화생활비", "OTT", "넷플릭스", 17_000, wf.card);
    if (nov && day === 19) add("m-jh", d, "19:49:22", "의료비", "보험료", "DB손해보험 운전자보험", 37_000, jh.account); // 정기 항목 미등록 예시
    if (nov && day === 22) add("m-jh", d, "11:00:00", "경조사회비", "축의금", "친구 결혼식 축의금", 100_000, jh.account);
    if (nov && day === 25) {
      add("m-jh", d, "09:00:00", "수입", "급여", "급여", 4_200_000, jh.account);
      add("m-wf", d, "09:05:00", "수입", "급여", "급여", 3_600_000, wf.account);
    }
    if (nov && day === 26) {
      add("m-jh", d, "09:30:00", "저축성지출", "예/적금", "적금 납입", 1_000_000, jh.account);
      add("m-jh", d, "09:31:00", "저축성지출", "주택청약", "주택청약", 100_000, jh.account);
      add("m-wf", d, "09:30:00", "저축성지출", "주택청약", "주택청약", 100_000, wf.account);
      add("m-wf", d, "09:40:00", "저축성지출", "비상금", "파킹통장", 300_000, wf.account);
    }
    if (d === "2026-12-08") add("m-jh", d, "09:12:44", "생활용품비", "기타 생활용품", "쿠팡", -12_900, jh.card); // 환불

    // 변동 (사람마다 하루 0~3건)
    for (const m of ["m-jh", "m-wf"] as const) {
      const n = Math.floor(r() * (weekend ? 4 : 2.6));
      for (let i = 0; i < n; i++) {
        const [g, c, desc, lo, hi] = SHOPS[Math.floor(r() * SHOPS.length)];
        const amt = lo + r() * (hi - lo);
        const disc = c === "커피숍" && r() < 0.4 ? Math.round((amt * 0.1) / 10) * 10 : 0;
        const time = `${pad(8 + Math.floor(r() * 14))}:${pad(Math.floor(r() * 60))}:${pad(Math.floor(r() * 60))}`;
        const pay = m === "m-wf" && r() < 0.4 ? wf.account : PAY[m].card;
        add(m, d, time, g, c, desc, amt - disc, pay, { discount: disc });
      }
    }
  }
  return out;
}

export const TRANSACTIONS: Transaction[] = build();
