import { describe, expect, it } from "vitest";
import { fit, itValue, limits, parseCode, tolerance } from "../src/core/iso286";

const t = (size: number, code: string) => {
  const d = tolerance(size, code);
  return [d.upper, d.lower];
};

describe("표 1 IT 값", () => {
  it("대표값", () => {
    expect(itValue("7", 25)).toBe(21);
    expect(itValue("6", 40)).toBe(16);
    expect(itValue("01", 3)).toBe(0.3);
    expect(itValue("18", 500)).toBe(9700);
  });
  it("치수 구분 경계: 초과~이하", () => {
    expect(itValue("7", 30)).toBe(21);
    expect(itValue("7", 30.001)).toBe(25);
  });
  it("범위 밖", () => {
    expect(() => itValue("7", 0)).toThrow();
    expect(() => itValue("7", 3151)).toThrow(/3150/);
  });
});

describe("500 mm 초과 ~ 3150 mm (표 1~5 계속)", () => {
  it("IT 값", () => {
    expect(itValue("7", 600)).toBe(70);
    expect(itValue("7", 630.001)).toBe(80);
    expect(itValue("1", 3150)).toBe(26);
    expect(itValue("18", 3150)).toBe(33000);
    expect(() => itValue("0", 600)).toThrow(/IT1~IT18/);
  });
  it("구멍·축 한계 편차", () => {
    expect(t(600, "H7")).toEqual([70, 0]);
    expect(t(600, "g6")).toEqual([-22, -66]);
    expect(t(600, "f7")).toEqual([-76, -146]);
    expect(t(600, "K7")).toEqual([0, -70]);
    expect(t(600, "k6")).toEqual([44, 0]);
    expect(t(600, "M7")).toEqual([-26, -96]);
    expect(t(600, "n6")).toEqual([88, 44]);
    expect(t(600, "P7")).toEqual([-78, -148]);
    expect(t(1500, "s6")).toEqual([798, 720]);
    expect(t(1500, "S7")).toEqual([-720, -845]);
    expect(t(3000, "u6")).toEqual([3335, 3200]);
    expect(t(1000, "JS8")).toEqual([70, -70]);
  });
  it("구멍 = 축 부호 반대(Δ 없음)", () => {
    for (const L of ["D", "E", "F", "G", "H", "K", "M", "N", "P", "R", "S", "T", "U"]) {
      const hole = tolerance(800, `${L}7`), shaft = tolerance(800, `${L.toLowerCase()}7`);
      expect(hole.fundamental + shaft.fundamental).toBe(0);
    }
  });
  it("규정 없는 기호", () => {
    expect(() => tolerance(600, "A9")).toThrow(/500 mm 초과/);
    expect(() => tolerance(600, "j6")).toThrow(/500 mm 초과/);
    expect(() => tolerance(600, "x7")).toThrow(/500 mm 초과/);
  });
  it("끼워맞춤 H7/g6 @1000", () => {
    const f = fit(1000, "H7/g6");
    expect([f.maxClearance, f.minClearance]).toEqual([90 + 26 + 56, 26]);
  });
});

describe("KS B ISO 286-1 4.3.2.5 보기 (정답)", () => {
  it("보기 1: 20 K7 = +6 / −15", () => expect(t(20, "K7")).toEqual([6, -15]));
  it("보기 2: 40 U6 = −55 / −71", () => expect(t(40, "U6")).toEqual([-55, -71]));
});

describe("DCS 오류 회귀(Δ, J/j, k/N 등급 조건)", () => {
  // 수치 교차 확인: 표에서 계산한 값과 일반 공학 핸드북의 18~30 mm 값 비교
  it("25 K7 / M7 / N7 / P7 (Δ=8)", () => {
    expect(t(25, "K7")).toEqual([6, -15]);
    expect(t(25, "M7")).toEqual([0, -21]);
    expect(t(25, "N7")).toEqual([-7, -28]);
    expect(t(25, "P7")).toEqual([-14, -35]);
  });
  it("P8 이상은 Δ를 더하지 않음", () => expect(t(25, "P8")).toEqual([-22, -55]));
  it("K8 은 Δ 포함, N9 는 ES=0", () => {
    expect(t(25, "K8")).toEqual([10, -23]);
    expect(t(20, "N9")).toEqual([0, -52]);
  });
  it("J7, j6 은 표 값(IT/3 아님)", () => {
    expect(t(25, "J7")).toEqual([12, -9]);
    expect(t(25, "j6")).toEqual([9, -4]);
  });
  it("축 k: IT4~IT7만 ei>0, 그 외 0", () => {
    expect(t(100, "k6")).toEqual([25, 3]);
    expect(t(10, "k6")).toEqual([10, 1]);
    expect(t(100, "k8")).toEqual([54, 0]);
  });
  it("M6 250~315 특례 ES=−9", () => expect(t(300, "M6")).toEqual([-9, -41]));
});

describe("일반", () => {
  it("H·h·JS·js", () => {
    expect(t(10, "H7")).toEqual([15, 0]);
    expect(t(10, "h6")).toEqual([0, -9]);
    expect(t(25, "JS7")).toEqual([10.5, -10.5]);
    expect(t(25, "js6")).toEqual([6.5, -6.5]);
  });
  it("a~g, r~zc 세분 구간", () => {
    expect(t(10, "g6")).toEqual([-5, -14]);
    expect(t(50, "s6")).toEqual([59, 43]);
    expect(t(60, "C11")).toEqual([140 + 190, 140]);
    expect(t(250, "u6")).toEqual([284 + 29, 284]);
  });
  it("규정 없는 조합은 오류", () => {
    expect(() => tolerance(20, "T7")).toThrow();
    expect(() => tolerance(100, "CD8")).toThrow();
    expect(() => tolerance(20, "J9")).toThrow();
    expect(() => tolerance(1, "A11")).toThrow();
    expect(() => parseCode("Q7")).toThrow();
  });
});

describe("끼워맞춤", () => {
  it("H7/g6 헐거움", () => {
    const f = fit(25, "H7/g6");
    expect(f.maxClearance).toBe(21 + 20);
    expect(f.minClearance).toBe(7);
    expect(f.type).toBe("clearance");
  });
  it("H7/k6 중간, H7/p6 억지, H7/s6 억지", () => {
    expect(fit(25, "H7/k6").type).toBe("transition");
    expect(fit(25, "H7/p6").type).toBe("interference");
    expect(fit(50, "H7/s6")).toMatchObject({ maxClearance: 25 - 43, minClearance: -59, type: "interference" });
  });
  it("한계 치수(mm)", () => expect(limits(tolerance(20, "K7"))).toEqual({ max: 20.006, min: 19.985 }));
  it("입력 오류", () => expect(() => fit(25, "g6/H7")).toThrow());
});

import { TABLES } from "../src/core/iso286";
describe("표 옮겨 적기 검사(단조 증가)", () => {
  const nondec = (row: (number | null)[]) => {
    const v = row.filter((x): x is number => x !== null);
    return v.every((x, i) => i === 0 || x >= v[i - 1]);
  };
  it("IT: 치수가 커지면 증가, 등급이 오르면 증가", () => {
    for (const row of TABLES.IT) expect(row.every((x, i) => i === 0 || x > row[i - 1])).toBe(true);
    for (let g = 0; g < 20; g++) expect(nondec(TABLES.IT.map((r) => r[g]))).toBe(true);
  });
  it("A~G, R~ZC, P, K·M·N 크기", () => {
    for (const r of [...Object.values(TABLES.FINE_AC), ...Object.values(TABLES.MAIN_DG), ...Object.values(TABLES.FINE_RZ), TABLES.P_MAIN, TABLES.SHAFT_M, TABLES.SHAFT_N])
      expect(nondec(r)).toBe(true);
  });
  it("같은 치수에서 R<S<T<U<V<X<Y<Z<ZA<ZB<ZC, P<R", () => {
    const order = ["R", "S", "T", "U", "V", "X", "Y", "Z", "ZA", "ZB", "ZC"];
    for (let i = 0; i < 25; i++) {
      const v = order.map((k) => TABLES.FINE_RZ[k][i]).filter((x): x is number => x !== null);
      expect(v.every((x, j) => j === 0 || x > v[j - 1])).toBe(true);
    }
  });
  it("A>B>C, D>E>F>G", () => {
    for (let i = 0; i < 25; i++) expect(TABLES.FINE_AC.A[i]! > TABLES.FINE_AC.B[i]! && TABLES.FINE_AC.B[i]! > TABLES.FINE_AC.C[i]!).toBe(true);
    for (let i = 0; i < 13; i++) {
      const g = TABLES.MAIN_DG;
      expect(g.D[i]! > g.E[i]! && g.E[i]! > g.F[i]! && g.F[i]! > g.G[i]!).toBe(true);
    }
  });
  it("Δ = IT(n) − IT(n−1) (ISO 286-1 정의와 표 3 일치)", () => {
    // 표 1 IT 열: IT3 → 인덱스 4
    for (let r = 1; r < 13; r++)
      for (let g = 3; g <= 8; g++) expect(TABLES.DELTA[r][g - 3]).toBeCloseTo(TABLES.IT[r][g + 1] - TABLES.IT[r][g], 5);
  });
});
