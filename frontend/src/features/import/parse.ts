// 뱅크샐러드 내보내기 엑셀 → RawRow[] (05_엑셀가져오기_설계.md 2절).
// 브라우저에서만 실행한다. 원본 파일은 서버로 보내지 않고 아래 필드만 보낸다.
// "가계부"가 들어간 시트만 읽고, "뱅샐현황" 시트는 아예 열지 않는다(시트 이름만 먼저 읽어 대상 시트만 파싱).
import * as XLSX from "xlsx";

export interface RawRow {
  d: string; // YYYY-MM-DD
  t: string; // HH:mm:ss
  type: string; // 지출 · 수입 · 이체 (없으면 금액 부호로)
  cat: string; // 뱅샐 대분류 (없으면 미분류)
  desc: string;
  raw: number; // 부호 유지, 원 단위
  pay: string;
  memo: string;
}

export class ImportParseError extends Error {}

// 04_화면설계서.md 8절 문구
export const MSG_NO_SHEET = "“가계부 내역” 시트가 없어요. 뱅크샐러드 내보내기 파일이 맞는지 확인해 주세요.";
export const MSG_NO_HEADER = "“날짜”, “금액” 열이 있는 시트를 찾지 못했어요. 뱅크샐러드 내보내기 파일이 맞는지 확인해 주세요.";
export const MSG_EMPTY = "읽을 내역이 없어요.";

const SHEET_KEYWORD = "가계부";
const NEVER_READ = "뱅샐현황";

const pad = (n: number, w = 2) => String(n).padStart(w, "0");

export function parseWorkbook(data: ArrayBuffer): RawRow[] {
  const names = XLSX.read(data, { type: "array", bookSheets: true }).SheetNames;
  const target = names.find((n) => n.includes(SHEET_KEYWORD) && !n.includes(NEVER_READ));
  if (!target) throw new ImportParseError(MSG_NO_SHEET);

  const wb = XLSX.read(data, { type: "array", sheets: target, cellDates: true });
  const sheet = wb.Sheets[target];
  const grid = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: "" });
  return parseGrid(grid);
}

/** 시트 내용(행 배열)을 RawRow로. 헤더 = "날짜"와 "금액"을 모두 가진 첫 행 */
export function parseGrid(grid: unknown[][]): RawRow[] {
  const headerAt = grid.findIndex((row) => {
    const cells = row.map((c) => String(c).trim());
    return cells.includes("날짜") && cells.includes("금액");
  });
  if (headerAt < 0) throw new ImportParseError(MSG_NO_HEADER);

  const header = grid[headerAt].map((c) => String(c).trim());
  const col = (name: string) => header.indexOf(name);
  const at = (row: unknown[], name: string) => (col(name) >= 0 ? row[col(name)] : "");

  const rows: RawRow[] = [];
  for (const row of grid.slice(headerAt + 1)) {
    const dateCell = at(row, "날짜");
    const amountCell = at(row, "금액");
    if (isBlank(dateCell) || isBlank(amountCell)) continue;
    const d = toDate(dateCell);
    if (!d) continue; // 날짜를 못 읽은 행만 버린다
    const raw = toAmount(amountCell);
    const type = text(at(row, "타입")) || (raw < 0 ? "지출" : "수입");
    rows.push({
      d,
      t: toTime(at(row, "시간")),
      type,
      cat: text(at(row, "대분류")) || "미분류",
      desc: text(at(row, "내용")),
      raw,
      pay: text(at(row, "결제수단")),
      memo: text(at(row, "메모")),
    });
  }
  if (rows.length === 0) throw new ImportParseError(MSG_EMPTY);
  return rows;
}

const isBlank = (v: unknown) => v === null || v === undefined || String(v).trim() === "";
const text = (v: unknown) => (isBlank(v) ? "" : String(v).trim());

/** Date → 로컬 날짜 / 숫자 → 엑셀 직렬일 / 문자열 → 2026.12.1, 2026-12-01 … */
export function toDate(v: unknown): string | null {
  if (v instanceof Date) {
    if (Number.isNaN(v.getTime())) return null;
    return `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}`;
  }
  if (typeof v === "number") {
    const p = XLSX.SSF.parse_date_code(v);
    return p ? `${p.y}-${pad(p.m)}-${pad(p.d)}` : null;
  }
  const m = /(\d{4})\D+(\d{1,2})\D+(\d{1,2})/.exec(String(v));
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return `${y}-${pad(mo)}-${pad(d)}`;
}

/** Date → HH:mm:ss / 숫자 → 하루 비율 / 문자열 H:mm(:ss) / 없으면 00:00:00 */
export function toTime(v: unknown): string {
  if (v instanceof Date && !Number.isNaN(v.getTime())) {
    return `${pad(v.getHours())}:${pad(v.getMinutes())}:${pad(v.getSeconds())}`;
  }
  if (typeof v === "number") {
    const secs = Math.round((v - Math.floor(v)) * 86400) % 86400;
    return `${pad(Math.floor(secs / 3600))}:${pad(Math.floor((secs % 3600) / 60))}:${pad(secs % 60)}`;
  }
  const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(String(v ?? "").trim());
  return m ? `${pad(Number(m[1]))}:${m[2]}:${m[3] ?? "00"}` : "00:00:00";
}

/** "−1,200원" → −1200. 숫자로 못 읽으면 0. 부호 유지 */
export function toAmount(v: unknown): number {
  if (typeof v === "number") return Math.round(v);
  const s = String(v).replace(/[,원\s]/g, "").replace(/[−–]/g, "-");
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n) : 0;
}
