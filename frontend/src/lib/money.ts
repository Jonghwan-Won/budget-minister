// 금액 표시 함수 (설계: 02_도메인_규칙.md 3.3절). 계산은 서버가 하고, 화면은 표시만 한다.

/** 원 단위, 천 단위 쉼표. 예) 1234500 → "1,234,500" */
export const won = (n: number): string => Math.round(n).toLocaleString("ko-KR");

/** 만원 단위. 절대값 100만원 이상이면 정수, 미만이면 소수 1자리(.0 생략). 예) 45000 → "4.5만원" */
export const man = (n: number): string => {
  const v = n / 10000;
  const text = Math.abs(v) >= 100 ? Math.round(v).toLocaleString("ko-KR") : v.toFixed(1).replace(/\.0$/, "");
  return `${text}만원`;
};

/** 결산표·달력용 만원 정수, 0이면 "–" */
export const m1 = (n: number): string => (n ? Math.round(n / 10000).toLocaleString("ko-KR") : "–");
