// 시간 직접 입력: 타이핑을 HH:mm으로 다듬고, 저장할 때 해석한다.

/**
 * 입력 중 다듬기: 숫자와 ':'만 남긴다. ':'를 안 쳤으면 숫자 4개가 되었을 때만 "HH:mm"으로 바꾼다.
 * 3자리는 "9:30"인지 "14:3…"인지 모르니 그대로 두고, 칸을 벗어날 때 parseTime이 H:mm으로 읽는다.
 * "1430" → "14:30", "930" → "930", "9:05" → "9:05"(직접 친 ':'는 그대로)
 */
export function formatTimeTyping(text: string): string {
  const cleaned = text.replace(/[^\d:]/g, "");
  if (cleaned.includes(":")) {
    const [h, m = ""] = cleaned.split(":");
    return `${h.slice(0, 2)}:${m.replace(/:/g, "").slice(0, 2)}`;
  }
  const digits = cleaned.slice(0, 4);
  return digits.length === 4 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
}

/**
 * 저장할 때 해석. 빈칸 = "" (시간 없음), 해석 못 하면 null.
 * "9" → "09:00", "930" → "09:30", "1430" → "14:30", "9:5" → "09:05", "24:00" → null
 */
export function parseTime(text: string): string | null {
  const t = text.trim();
  if (!t) return "";
  let h: number;
  let m: number;
  const colon = /^(\d{1,2}):(\d{1,2})$/.exec(t);
  if (colon) {
    h = Number(colon[1]);
    m = Number(colon[2]);
  } else if (/^\d{1,4}$/.test(t)) {
    // 숫자만: 1~2자리 = 시, 3자리 = H:mm, 4자리 = HH:mm
    if (t.length <= 2) [h, m] = [Number(t), 0];
    else [h, m] = [Number(t.slice(0, t.length - 2)), Number(t.slice(-2))];
  } else {
    return null;
  }
  if (h > 23 || m > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
