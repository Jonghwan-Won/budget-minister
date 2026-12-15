import { describe, expect, it } from "vitest";
import { formatTimeTyping, parseTime } from "./time";

describe("시간 입력 다듬기", () => {
  it("숫자만 치면 네 자리가 됐을 때만 ':'를 넣는다 (세 자리는 칸을 벗어날 때 해석)", () => {
    expect(formatTimeTyping("14")).toBe("14");
    expect(formatTimeTyping("930")).toBe("930");
    expect(formatTimeTyping("1430")).toBe("14:30");
    expect(formatTimeTyping("14305")).toBe("14:30");
  });

  it("직접 친 ':'는 그대로 두고 숫자 외 글자는 버린다", () => {
    expect(formatTimeTyping("9:05")).toBe("9:05");
    expect(formatTimeTyping("9시05분")).toBe("905"); // 칸을 벗어나면 09:05
    expect(formatTimeTyping("12:345")).toBe("12:34");
  });

  it("입력 → 칸을 벗어날 때 해석까지 이어서", () => {
    expect(parseTime(formatTimeTyping("930"))).toBe("09:30");
    expect(parseTime(formatTimeTyping("9시05분"))).toBe("09:05");
  });
});

describe("시간 해석", () => {
  it("여러 형태를 HH:mm으로", () => {
    expect(parseTime("9")).toBe("09:00");
    expect(parseTime("930")).toBe("09:30");
    expect(parseTime("1430")).toBe("14:30");
    expect(parseTime("9:5")).toBe("09:05");
    expect(parseTime("09:30")).toBe("09:30");
  });

  it("빈칸은 시간 없음", () => {
    expect(parseTime("  ")).toBe("");
  });

  it("범위를 넘거나 못 읽으면 null", () => {
    expect(parseTime("24:00")).toBeNull();
    expect(parseTime("12:60")).toBeNull();
    expect(parseTime("2460")).toBeNull();
    expect(parseTime("1:2:3")).toBeNull();
  });
});
