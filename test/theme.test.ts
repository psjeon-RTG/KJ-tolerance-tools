import { describe, expect, it } from "vitest";
import { contrastRatio, parseHex, themeVars } from "../src/core/theme";

describe("parseHex", () => {
  it("6자리·3자리 색을 읽는다", () => {
    expect(parseHex("#003366")).toEqual([0, 51, 102]);
    expect(parseHex("fff")).toEqual([255, 255, 255]);
  });
  it("형식이 틀리면 null", () => {
    expect(parseHex("red")).toBeNull();
    expect(parseHex(undefined)).toBeNull();
  });
});

describe("contrastRatio", () => {
  it("흑백 대비는 21", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
  });
});

describe("themeVars", () => {
  it("테마 정보가 없으면 시스템 설정을 따른다", () => {
    expect(themeVars(undefined, false).dark).toBe(false);
    expect(themeVars(undefined, true).dark).toBe(true);
  });

  it("다크 배경에서 Office가 어두운 글자색을 주면 밝은 글자로 바꾼다", () => {
    // 시험판 문제 재현: 다크 배경 + 검은 글자 → 안 보임
    const v = themeVars({ bodyBackgroundColor: "#262626", bodyForegroundColor: "#222222" });
    expect(v.dark).toBe(true);
    expect(contrastRatio(v["--fg"], v["--bg"])).toBeGreaterThanOrEqual(4.5);
  });

  it("대비가 충분한 Office 글자색은 그대로 쓴다", () => {
    const v = themeVars({ bodyBackgroundColor: "#FFFFFF", bodyForegroundColor: "#262626" });
    expect(v.dark).toBe(false);
    expect(v["--fg"]).toBe("#262626");
  });

  it("컨트롤 글자색도 컨트롤 배경과 대비를 확보한다", () => {
    const v = themeVars({
      bodyBackgroundColor: "#1F1F1F",
      controlBackgroundColor: "#2B2B2B",
      controlForegroundColor: "#303030",
    });
    expect(contrastRatio(v["--control-fg"], v["--control-bg"])).toBeGreaterThanOrEqual(4.5);
  });
});
