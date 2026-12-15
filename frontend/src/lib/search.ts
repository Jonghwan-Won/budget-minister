// 목록 자동완성 검색: 대소문자·공백 무시 + 한글 초성 검색("ㅅㅂ" → "식비")

const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const HANGUL_START = 0xac00;
const HANGUL_END = 0xd7a3;

/** 한글 음절은 초성으로 바꾸고 나머지 글자는 그대로 둔다 */
export function choseong(text: string): string {
  let out = "";
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    out += code >= HANGUL_START && code <= HANGUL_END ? CHO[Math.floor((code - HANGUL_START) / 588)] : ch;
  }
  return out;
}

// NFKC는 쓰지 않는다: 자판으로 친 초성(ㅅ)을 다른 문자(ᄉ)로 바꿔 초성 검색이 깨진다
// 공백과 구분 기호(/ › · - _)는 무시한다: "외식 배달" → "외식/배달"
const normalize = (s: string) => s.normalize("NFC").toLowerCase().replace(/[\s/›·\-_]+/g, "");

/** 검색어가 비었으면 모두 맞음. 글자 그대로 포함하거나, 초성끼리 포함하면 맞음 */
export function matches(label: string, query: string): boolean {
  const q = normalize(query);
  if (!q) return true;
  const l = normalize(label);
  return l.includes(q) || choseong(l).includes(choseong(q));
}
