import { describe, expect, it } from "vitest";
import { choseong, matches } from "./search";

describe("자동완성 검색", () => {
  it("한글 음절을 초성으로 바꾼다", () => {
    expect(choseong("식비 › 외식/배달")).toBe("ㅅㅂ › ㅇㅅ/ㅂㄷ");
  });

  it("글자 그대로 포함하면 맞음 (공백·대소문자 무시)", () => {
    expect(matches("문화생활비 › OTT", "ott")).toBe(true);
    expect(matches("식비 › 외식/배달", "외식 배달")).toBe(true);
    expect(matches("식비 › 외식/배달", "택시")).toBe(false);
  });

  it("초성으로 찾는다", () => {
    expect(matches("통신비 › 구독서비스", "ㄱㄷ")).toBe(true);
    expect(matches("식비 › 커피숍", "ㅋㅍ")).toBe(true);
    expect(matches("식비 › 커피숍", "ㅌㅅ")).toBe(false);
  });

  it("글자와 초성을 섞어 써도 맞음", () => {
    expect(matches("통신비 › 구독서비스", "구ㄷ")).toBe(true);
  });

  it("검색어가 비면 모두 맞음", () => {
    expect(matches("아무거나", "  ")).toBe(true);
  });
});
