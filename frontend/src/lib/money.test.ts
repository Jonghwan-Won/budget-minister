import { describe, expect, it } from "vitest";
import { m1, man, pct, signedMan, won } from "./money";

// 08_테스트시나리오.md AGG-11
describe("money", () => {
  it("won: 천 단위 쉼표", () => {
    expect(won(1_234_500)).toBe("1,234,500");
  });

  it("man: 100만원 이상은 정수, 미만은 소수 1자리(.0 생략)", () => {
    expect(man(1_234_567)).toBe("123만원");
    expect(man(45_000)).toBe("4.5만원");
    expect(man(40_000)).toBe("4만원");
    expect(man(-2_000_000)).toBe("-200만원");
  });

  it("m1: 만원 정수, 0이면 대시", () => {
    expect(m1(12_340_000)).toBe("1,234");
    expect(m1(0)).toBe("–");
  });

  it("signedMan: 양수는 +, 음수는 빼기 기호(−), 0은 부호 없음", () => {
    expect(signedMan(860_000)).toBe("+86만원");
    expect(signedMan(-860_000)).toBe("−86만원");
    expect(signedMan(0)).toBe("0만원");
  });

  it("pct: 비율 표시, 지나치게 큰 값은 999%로 줄임", () => {
    expect(pct(0.254)).toBe("25%");
    expect(pct(0.254, 1)).toBe("25.4%");
    expect(pct(-0.5)).toBe("−50%");
    expect(pct(1.5)).toBe("150%");
    expect(pct(155.37)).toBe("999% 이상");
    expect(pct(-154.37)).toBe("−999% 이하");
  });
});
