import { describe, expect, it } from "vitest";
import { computeBatch, fitReport, HEADERS } from "../src/core/fitBatch";

describe("일괄 계산", () => {
  it("2열: 머리행 + 공차역", () => {
    const r = computeBatch([["치수", "기호"], [20, "K7"], ["Ø25", "g6"], [null, null]]);
    expect(r.mode).toBe("tol");
    expect(r.rows[0]).toEqual(HEADERS.tol);
    expect(r.rows[1]).toEqual([6, -15, 20.006, 19.985, 21]);
    expect(r.rows[2].slice(0, 2)).toEqual([-7, -20]);
    expect(r.rows[3]).toEqual(["", "", "", "", ""]);
  });
  it("3열: 끼워맞춤, 오류 행은 메시지", () => {
    const r = computeBatch([[25, "H7", "g6"], [20, "T7", "h6"]]);
    expect(r.mode).toBe("fit");
    expect(r.rows[0]).toEqual([21, 0, -7, -20, 41, 7, "헐거운 끼워맞춤"]);
    expect(String(r.rows[1][0])).toMatch(/^오류/);
    expect(r.errors).toBe(1);
  });
  it("열 수 오류", () => expect(() => computeBatch([[1]])).toThrow());
  it("단건 보고 표", () => {
    const t = fitReport(25, "H7", "p6");
    expect(t[0][0]).toBe("Ø25 H7/p6");
    expect(t[3][4]).toBe("억지 끼워맞춤");
  });
});
