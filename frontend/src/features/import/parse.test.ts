import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { MSG_NO_HEADER, MSG_NO_SHEET, parseGrid, parseWorkbook, toAmount, toDate, toTime } from "./parse";

// 08_테스트시나리오.md 4절 IMP-E1 ~ IMP-E7
const HEADER = ["날짜", "시간", "타입", "대분류", "소분류", "내용", "금액", "화폐", "결제수단", "메모"];

function workbook(sheets: Record<string, unknown[][]>): ArrayBuffer {
  const wb = XLSX.utils.book_new();
  for (const [name, aoa] of Object.entries(sheets)) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), name);
  return XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
}

describe("parseWorkbook", () => {
  it("IMP-E1 '가계부' 시트가 없으면 안내 문구", () => {
    expect(() => parseWorkbook(workbook({ Sheet1: [HEADER] }))).toThrow(MSG_NO_SHEET);
  });

  it("IMP-E2 헤더에 '금액'이 없으면 안내 문구", () => {
    expect(() => parseWorkbook(workbook({ 가계부내역: [["날짜", "내용"]] }))).toThrow(MSG_NO_HEADER);
  });

  it("IMP-E3 헤더 위 제목 행 3줄을 건너뛰고 읽는다, 뱅샐현황 시트는 무시", () => {
    const rows = parseWorkbook(
      workbook({
        뱅샐현황: [["날짜", "금액"], ["2026-01-01", 999]],
        "가계부 내역": [
          ["뱅크샐러드 가계부"],
          [""],
          ["기간: 2026-12"],
          HEADER,
          ["2026-12-01", "08:00", "이체", "대출", "", "삼성화재대출", -1850000, "KRW", "KB 입출금통장", ""],
        ],
      }),
    );
    expect(rows).toEqual([
      { d: "2026-12-01", t: "08:00:00", type: "이체", cat: "대출", desc: "삼성화재대출", raw: -1850000, pay: "KB 입출금통장", memo: "" },
    ]);
  });
});

describe("셀 변환", () => {
  it("IMP-E4 날짜: 직렬값 · '2026.12.1' · Date 모두 2026-12-01", () => {
    expect(toDate(46357)).toBe("2026-12-01");
    expect(toDate("2026.12.1")).toBe("2026-12-01");
    expect(toDate(new Date(2026, 11, 1))).toBe("2026-12-01");
  });

  it("IMP-E5 시간: 0.5 · '9:05' · 빈칸", () => {
    expect(toTime(0.5)).toBe("12:00:00");
    expect(toTime("9:05")).toBe("09:05:00");
    expect(toTime("")).toBe("00:00:00");
  });

  it("IMP-E6 금액: '−1,200원' · ' 3,000 '", () => {
    expect(toAmount("−1,200원")).toBe(-1200);
    expect(toAmount(" 3,000 ")).toBe(3000);
  });

  it("IMP-E7 날짜를 못 읽은 행만 버린다", () => {
    const rows = parseGrid([
      HEADER,
      ["언젠가", "", "지출", "식사", "", "어딘가", -1000, "", "", ""],
      ["2026-12-02", "", "지출", "식사", "", "점심", -9000, "", "현금", ""],
    ]);
    expect(rows.map((r) => r.desc)).toEqual(["점심"]);
  });

  it("타입이 비어 있으면 금액 부호로, 대분류가 비면 미분류", () => {
    const [out, inc] = parseGrid([HEADER, ["2026-12-02", "", "", "", "", "a", -1, "", "", ""], ["2026-12-02", "", "", "", "", "b", 1, "", "", ""]]);
    expect([out.type, out.cat, inc.type]).toEqual(["지출", "미분류", "수입"]);
  });
});
