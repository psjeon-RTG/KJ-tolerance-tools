/**
 * ISO 286-1:2010 (KS B ISO 286-1) 한계 편차 계산. 호칭 치수 3150 mm 이하.
 * 단위: µm. 수치 출처: KS B ISO 286-1:2010 표 1~5 (사용자 제공 원문 이미지에서 옮김).
 * 규칙 근거:
 *  - 4.3.2.5: K·M·N(IT8 이하), P~ZC(IT7 이하)는 표 3의 Δ를 더함
 *  - 표 2 각주 b: M6, 250~315 mm 는 ES = −9 µm
 *  - JS/js: 편차 = ±ITn/2
 *  - 500 mm 초과(표 1~5 계속): IT1~IT18만, 기본 편차는 D~U(d~u) 중 규정된 것만, Δ 없음
 *    (구멍 편차 = 축 편차의 부호 반대: K=0, M=−m, N=−n, P~U=−p~−u)
 */

/** 주 치수 구분(이하) */
const MAIN = [3, 6, 10, 18, 30, 50, 80, 120, 180, 250, 315, 400, 500];
/** 세분 치수 구분(이하). A·B·C, R~ZC 등에 사용 */
const FINE = [3, 6, 10, 14, 18, 24, 30, 40, 50, 65, 80, 100, 120, 140, 160, 180, 200, 225, 250, 280, 315, 355, 400, 450, 500];

export const GRADES = ["01", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15", "16", "17", "18"] as const;
export type Grade = (typeof GRADES)[number];

/** 표 1: IT 값(µm), 행 = MAIN, 열 = GRADES 순서 */
const IT: number[][] = [
  [0.3, 0.5, 0.8, 1.2, 2, 3, 4, 6, 10, 14, 25, 40, 60, 100, 140, 250, 400, 600, 1000, 1400],
  [0.4, 0.6, 1, 1.5, 2.5, 4, 5, 8, 12, 18, 30, 48, 75, 120, 180, 300, 480, 750, 1200, 1800],
  [0.4, 0.6, 1, 1.5, 2.5, 4, 6, 9, 15, 22, 36, 58, 90, 150, 220, 360, 580, 900, 1500, 2200],
  [0.5, 0.8, 1.2, 2, 3, 5, 8, 11, 18, 27, 43, 70, 110, 180, 270, 430, 700, 1100, 1800, 2700],
  [0.6, 1, 1.5, 2.5, 4, 6, 9, 13, 21, 33, 52, 84, 130, 210, 330, 520, 840, 1300, 2100, 3300],
  [0.6, 1, 1.5, 2.5, 4, 7, 11, 16, 25, 39, 62, 100, 160, 250, 390, 620, 1000, 1600, 2500, 3900],
  [0.8, 1.2, 2, 3, 5, 8, 13, 19, 30, 46, 74, 120, 190, 300, 460, 740, 1200, 1900, 3000, 4600],
  [1, 1.5, 2.5, 4, 6, 10, 15, 22, 35, 54, 87, 140, 220, 350, 540, 870, 1400, 2200, 3500, 5400],
  [1.2, 2, 3.5, 5, 8, 12, 18, 25, 40, 63, 100, 160, 250, 400, 630, 1000, 1600, 2500, 4000, 6300],
  [2, 3, 4.5, 7, 10, 14, 20, 29, 46, 72, 115, 185, 290, 460, 720, 1150, 1850, 2900, 4600, 7200],
  [2.5, 4, 6, 8, 12, 16, 23, 32, 52, 81, 130, 210, 320, 520, 810, 1300, 2100, 3200, 5200, 8100],
  [3, 5, 7, 9, 13, 18, 25, 36, 57, 89, 140, 230, 360, 570, 890, 1400, 2300, 3600, 5700, 8900],
  [4, 6, 8, 10, 15, 20, 27, 40, 63, 97, 155, 250, 400, 630, 970, 1550, 2500, 4000, 6300, 9700],
];

/** 표 3: Δ 값(µm), 행 = MAIN, 열 = IT3..IT8 */
const DELTA: number[][] = [
  [0, 0, 0, 0, 0, 0],
  [1, 1.5, 1, 3, 4, 6],
  [1, 1.5, 2, 3, 6, 7],
  [1, 2, 3, 3, 7, 9],
  [1.5, 2, 3, 4, 8, 12],
  [1.5, 3, 4, 5, 9, 14],
  [2, 3, 5, 6, 11, 16],
  [2, 4, 5, 7, 13, 19],
  [3, 4, 6, 7, 15, 23],
  [3, 4, 6, 9, 17, 26],
  [4, 4, 7, 9, 20, 29],
  [4, 5, 7, 11, 21, 32],
  [5, 5, 7, 13, 23, 34],
];

type Row = (number | null)[];
const n = null;

/** 표 2·4: 구멍 EI = 축 −es (A~G / a~g). 값은 구멍 EI 부호(+) */
const FINE_AC: Record<string, Row> = {
  A: [270, 270, 280, 290, 290, 300, 300, 310, 320, 340, 360, 380, 410, 460, 520, 580, 660, 740, 820, 920, 1050, 1200, 1350, 1500, 1650],
  B: [140, 140, 150, 150, 150, 160, 160, 170, 180, 190, 200, 220, 240, 260, 280, 310, 340, 380, 420, 480, 540, 600, 680, 760, 840],
  C: [60, 70, 80, 95, 95, 110, 110, 120, 130, 140, 150, 170, 180, 200, 210, 230, 240, 260, 280, 300, 330, 360, 400, 440, 480],
};
const MAIN_DG: Record<string, Row> = {
  CD: [34, 46, 56, 70, 85, 100, n, n, n, n, n, n, n],
  D: [20, 30, 40, 50, 65, 80, 100, 120, 145, 170, 190, 210, 230],
  E: [14, 20, 25, 32, 40, 50, 60, 72, 85, 100, 110, 125, 135],
  EF: [10, 14, 18, 23, 28, 35, n, n, n, n, n, n, n],
  F: [6, 10, 13, 16, 20, 25, 30, 36, 43, 50, 56, 62, 68],
  FG: [4, 6, 8, 10, 12, 15, n, n, n, n, n, n, n],
  G: [2, 4, 5, 6, 7, 9, 10, 12, 14, 15, 17, 18, 20],
};

/** 표 2: 구멍 J 의 ES (IT6, IT7, IT8) */
const HOLE_J: number[][] = [
  [2, 4, 6], [5, 6, 10], [5, 8, 12], [6, 10, 15], [8, 12, 20], [10, 14, 24], [13, 18, 28],
  [16, 22, 34], [18, 26, 41], [22, 30, 47], [25, 36, 55], [29, 39, 60], [33, 43, 66],
];
/** 표 4: 축 j 의 ei (IT5·IT6, IT7, IT8) */
const SHAFT_J: Row[] = [
  [-2, -4, -6], [-2, -4, n], [-2, -5, n], [-3, -6, n], [-4, -8, n], [-5, -10, n], [-7, -12, n],
  [-9, -15, n], [-11, -18, n], [-13, -21, n], [-16, -26, n], [-18, -28, n], [-20, -32, n],
];

/** 표 2·3: K·M·N 기본값(IT8 이하는 여기에 Δ를 더함) */
const K_BASE = [0, -1, -1, -1, -2, -2, -2, -3, -3, -4, -4, -4, -5];
const M_BASE = [-2, -4, -6, -7, -8, -9, -11, -13, -15, -17, -20, -21, -23];
const N_BASE = [-4, -8, -10, -12, -15, -17, -20, -23, -27, -31, -34, -37, -40];

/** 표 3·5: P~ZC (구멍 ES 크기 = 축 ei, 부호만 반대). P는 MAIN, 나머지 FINE */
const P_MAIN = [6, 12, 15, 18, 22, 26, 32, 37, 43, 50, 56, 62, 68];
const FINE_RZ: Record<string, Row> = {
  R: [10, 15, 19, 23, 23, 28, 28, 34, 34, 41, 43, 51, 54, 63, 65, 68, 77, 80, 84, 94, 98, 108, 114, 126, 132],
  S: [14, 19, 23, 28, 28, 35, 35, 43, 43, 53, 59, 71, 79, 92, 100, 108, 122, 130, 140, 158, 170, 190, 208, 232, 252],
  T: [n, n, n, n, n, n, 41, 48, 54, 66, 75, 91, 104, 122, 134, 146, 166, 180, 196, 218, 240, 268, 294, 330, 360],
  U: [18, 23, 28, 33, 33, 41, 48, 60, 70, 87, 102, 124, 144, 170, 190, 210, 236, 258, 284, 315, 350, 390, 435, 490, 540],
  V: [n, n, n, n, 39, 47, 55, 68, 81, 102, 120, 146, 172, 202, 228, 252, 284, 310, 340, 385, 425, 475, 530, 595, 660],
  X: [20, 28, 34, 40, 45, 54, 64, 80, 97, 122, 146, 178, 210, 248, 280, 310, 350, 385, 425, 475, 525, 590, 660, 740, 820],
  Y: [n, n, n, n, n, 63, 75, 94, 114, 144, 174, 214, 254, 300, 340, 380, 425, 470, 520, 580, 650, 730, 820, 920, 1000],
  Z: [26, 35, 42, 50, 60, 73, 88, 112, 136, 172, 210, 258, 310, 365, 415, 465, 520, 575, 640, 710, 790, 900, 1000, 1100, 1250],
  ZA: [32, 42, 52, 64, 77, 98, 118, 148, 180, 226, 274, 335, 400, 470, 535, 600, 670, 740, 820, 920, 1000, 1150, 1300, 1450, 1600],
  ZB: [40, 50, 67, 90, 108, 136, 160, 200, 242, 300, 360, 445, 525, 620, 700, 780, 880, 960, 1050, 1200, 1300, 1500, 1650, 1850, 2100],
  ZC: [60, 80, 97, 130, 150, 188, 218, 274, 325, 405, 480, 585, 690, 800, 900, 1000, 1150, 1250, 1350, 1550, 1700, 1900, 2100, 2400, 2600],
};

/** 표 5: 축 k(IT4~IT7) ei, m, n ei */
const SHAFT_K47 = [0, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 4, 5];
const SHAFT_M = [2, 4, 6, 7, 8, 9, 11, 13, 15, 17, 20, 21, 23];
const SHAFT_N = [4, 8, 10, 12, 15, 17, 20, 23, 27, 31, 34, 37, 40];

// ───────────── 500 mm 초과 ~ 3150 mm (표 1~5 계속) ─────────────

/** 주 치수 구분(이하), 500 초과 */
const MAIN_L = [630, 800, 1000, 1250, 1600, 2000, 2500, 3150];
/** 세분 치수 구분(이하), 500 초과. R~U에 사용 */
const FINE_L = [560, 630, 710, 800, 900, 1000, 1120, 1250, 1400, 1600, 1800, 2000, 2240, 2500, 2800, 3150];
/** 표 1: IT1~IT18 값(µm), 행 = MAIN_L. IT01·IT0는 규정 없음 */
const IT_L: number[][] = [
  [9, 11, 16, 22, 32, 44, 70, 110, 175, 280, 440, 700, 1100, 1750, 2800, 4400, 7000, 11000],
  [10, 13, 18, 25, 36, 50, 80, 125, 200, 320, 500, 800, 1250, 2000, 3200, 5000, 8000, 12500],
  [11, 15, 21, 28, 40, 56, 90, 140, 230, 360, 560, 900, 1400, 2300, 3600, 5600, 9000, 14000],
  [13, 18, 24, 33, 47, 66, 105, 165, 260, 420, 660, 1050, 1650, 2600, 4200, 6600, 10500, 16500],
  [15, 21, 29, 39, 55, 78, 125, 195, 310, 500, 780, 1250, 1950, 3100, 5000, 7800, 12500, 19500],
  [18, 25, 35, 46, 65, 92, 150, 230, 370, 600, 920, 1500, 2300, 3700, 6000, 9200, 15000, 23000],
  [22, 30, 41, 55, 78, 110, 175, 280, 440, 700, 1100, 1750, 2800, 4400, 7000, 11000, 17500, 28000],
  [26, 36, 50, 68, 96, 135, 210, 330, 540, 860, 1350, 2100, 3300, 5400, 8600, 13500, 21000, 33000],
];
/** 표 2·4: D~G 구멍 EI(= 축 −es), MAIN_L */
const DG_L: Record<string, number[]> = {
  D: [260, 290, 320, 350, 390, 430, 480, 520],
  E: [145, 160, 170, 195, 220, 240, 260, 290],
  F: [76, 80, 86, 98, 110, 120, 130, 145],
  G: [22, 24, 26, 28, 30, 32, 34, 38],
};
/** 표 3·5: M·N·P 축 ei(= 구멍 −ES), MAIN_L */
const MNP_L: Record<string, number[]> = {
  M: [26, 30, 34, 40, 48, 58, 68, 76],
  N: [44, 50, 56, 66, 78, 92, 110, 135],
  P: [78, 88, 100, 120, 140, 170, 195, 240],
};
/** 표 3·5: R~U 축 ei(= 구멍 −ES), FINE_L */
const RU_L: Record<string, number[]> = {
  R: [150, 155, 175, 185, 210, 220, 250, 260, 300, 330, 370, 400, 440, 460, 550, 580],
  S: [280, 310, 340, 380, 430, 470, 520, 580, 640, 720, 820, 920, 1000, 1100, 1250, 1400],
  T: [400, 450, 500, 560, 620, 680, 780, 840, 960, 1050, 1200, 1350, 1500, 1650, 1900, 2100],
  U: [600, 660, 740, 840, 940, 1050, 1150, 1300, 1450, 1600, 1850, 2000, 2300, 2500, 2900, 3200],
};
/** 500 mm 초과에서 규정된 기본 편차(대문자 기준) */
export const LARGE_LETTERS = ["D", "E", "F", "G", "H", "JS", "K", "M", "N", "P", "R", "S", "T", "U"];

const MAX_SIZE = 3150;
const isLarge = (size: number) => size > 500;
const idxL = (bounds: number[], size: number) => bounds.findIndex((b) => size <= b);

function largeIt(grade: Grade, size: number): number {
  const g = gnum(grade);
  if (g < 1) fail(`IT${grade}는 500 mm 초과에 규정이 없습니다(IT1~IT18만).`);
  return IT_L[idxL(MAIN_L, size)][g - 1];
}

/** 500 mm 초과 기본 편차. kind 기준 부호로 반환 */
function largeFundamental(letter: string, kind: "hole" | "shaft", size: number): { v: number; side: "upper" | "lower" } {
  const L = letter.toUpperCase();
  if (!LARGE_LETTERS.includes(L)) fail(`기본 편차 ${letter}는 500 mm 초과에 규정이 없습니다(${kind === "hole" ? "D~U" : "d~u"} 중 J·V 이후 제외).`);
  const mi = idxL(MAIN_L, size), fi = idxL(FINE_L, size);
  const hole = kind === "hole";
  if (L in DG_L) return hole ? { v: DG_L[L][mi], side: "lower" } : { v: -DG_L[L][mi], side: "upper" };
  if (L === "H") return { v: 0, side: hole ? "lower" : "upper" };
  if (L === "K") return { v: 0, side: hole ? "upper" : "lower" };
  const v = L in MNP_L ? MNP_L[L][mi] : RU_L[L][fi];
  return hole ? { v: -v, side: "upper" } : { v, side: "lower" };
}

export const HOLE_LETTERS = ["A", "B", "C", "CD", "D", "E", "EF", "F", "FG", "G", "H", "JS", "J", "K", "M", "N", "P", "R", "S", "T", "U", "V", "X", "Y", "Z", "ZA", "ZB", "ZC"];
export const SHAFT_LETTERS = HOLE_LETTERS.map((l) => l.toLowerCase());

export class Iso286Error extends Error {}
const fail = (msg: string): never => {
  throw new Iso286Error(msg);
};

function idx(bounds: number[], size: number): number {
  if (!(size > 0)) fail("호칭 치수는 0보다 커야 합니다.");
  if (size > MAX_SIZE) fail(`호칭 치수는 ${MAX_SIZE} mm 이하로 입력하세요.`);
  return bounds.findIndex((b) => size <= b);
}
const gradeIndex = (g: Grade) => GRADES.indexOf(g);
/** IT01 → -1, IT0 → 0, IT1 → 1 ... */
const gnum = (g: Grade) => gradeIndex(g) - 1;

/** 표준 공차 IT 값(µm) */
export function itValue(grade: Grade, size: number): number {
  const gi = gradeIndex(grade);
  if (gi < 0) fail(`등급 IT${grade}는 없습니다.`);
  if (!(size > 0)) fail("호칭 치수는 0보다 커야 합니다.");
  if (size > MAX_SIZE) fail(`호칭 치수는 ${MAX_SIZE} mm 이하로 입력하세요.`);
  if (isLarge(size)) return largeIt(grade, size);
  return IT[idx(MAIN, size)][gi];
}

function delta(grade: Grade, mi: number): number {
  const g = gnum(grade);
  if (g < 3 || g > 8) fail(`Δ 값은 IT3~IT8에만 있습니다(IT${grade}).`);
  return DELTA[mi][g - 3];
}


export interface Deviation {
  /** 위 한계 편차 µm (구멍 ES / 축 es) */
  upper: number;
  /** 아래 한계 편차 µm (구멍 EI / 축 ei) */
  lower: number;
  /** 표준 공차 µm */
  it: number;
  /** 기본 편차 µm 와 그것이 위·아래 중 어느 쪽인지 */
  fundamental: number;
  fundamentalIs: "upper" | "lower" | "symmetric";
  kind: "hole" | "shaft";
  letter: string;
  grade: Grade;
  size: number;
}

const r3 = (v: number) => Math.round(v * 1000) / 1000;

/** 구멍 기본 편차: { value, side } */
function holeFundamental(L: string, grade: Grade, size: number): { v: number; side: "upper" | "lower" } {
  const mi = idx(MAIN, size), fi = idx(FINE, size), gn = gnum(grade);
  if (L in FINE_AC) {
    if (size <= 1) fail(`기본 편차 ${L}는 호칭 치수 1 mm 이하에 쓰지 않습니다.`);
    return { v: FINE_AC[L][fi]!, side: "lower" };
  }
  if (L in MAIN_DG) {
    const v = MAIN_DG[L][mi];
    if (v === null) fail(`기본 편차 ${L}는 ${size} mm 범위에 규정이 없습니다.`);
    return { v: v as number, side: "lower" };
  }
  if (L === "H") return { v: 0, side: "lower" };
  if (L === "J") {
    const k = [6, 7, 8].indexOf(gn);
    if (k < 0) fail("구멍 J는 IT6·IT7·IT8만 규정되어 있습니다.");
    return { v: HOLE_J[mi][k], side: "upper" };
  }
  if (L === "K") {
    if (gn <= 8) return { v: mi === 0 ? 0 : K_BASE[mi] + delta(grade, mi), side: "upper" };
    if (mi === 0) return { v: 0, side: "upper" };
    return fail("구멍 K의 IT8 초과는 3 mm 초과 범위에 규정이 없습니다.");
  }
  if (L === "M") {
    if (gn === 6 && mi === 10) return { v: -9, side: "upper" }; // 표 2 각주 b
    if (gn <= 8) return { v: mi === 0 ? -2 : M_BASE[mi] + delta(grade, mi), side: "upper" };
    return { v: M_BASE[mi], side: "upper" };
  }
  if (L === "N") {
    if (gn >= 8 && size <= 1) fail("IT8 이상의 N은 호칭 치수 1 mm 이하에 쓰지 않습니다.");
    if (gn <= 8) return { v: mi === 0 ? -4 : N_BASE[mi] + delta(grade, mi), side: "upper" };
    return { v: mi === 0 ? -4 : 0, side: "upper" };
  }
  // P ~ ZC
  const base = L === "P" ? P_MAIN[mi] : FINE_RZ[L]?.[fi];
  if (base === undefined) fail(`구멍 기본 편차 ${L}는 없습니다.`);
  if (base === null) fail(`기본 편차 ${L}는 ${size} mm 범위에 규정이 없습니다.`);
  const es = -(base as number);
  return { v: gn <= 7 ? es + delta(grade, mi) : es, side: "upper" };
}

/** 축 기본 편차 */
function shaftFundamental(l: string, grade: Grade, size: number): { v: number; side: "upper" | "lower" } {
  const L = l.toUpperCase(), mi = idx(MAIN, size), fi = idx(FINE, size), gn = gnum(grade);
  if (L in FINE_AC) {
    if (size <= 1) fail(`기본 편차 ${l}는 호칭 치수 1 mm 이하에 쓰지 않습니다.`);
    return { v: -FINE_AC[L][fi]!, side: "upper" };
  }
  if (L in MAIN_DG) {
    const v = MAIN_DG[L][mi];
    if (v === null) fail(`기본 편차 ${l}는 ${size} mm 범위에 규정이 없습니다.`);
    return { v: -(v as number), side: "upper" };
  }
  if (L === "H") return { v: 0, side: "upper" };
  if (L === "J") {
    const k = gn === 5 || gn === 6 ? 0 : gn === 7 ? 1 : gn === 8 ? 2 : -1;
    const v = k < 0 ? null : SHAFT_J[mi][k];
    if (v === null) fail("축 j는 IT5~IT7(3 mm 이하는 IT8까지)만 규정되어 있습니다.");
    return { v: v as number, side: "lower" };
  }
  if (L === "K") return { v: gn >= 4 && gn <= 7 ? SHAFT_K47[mi] : 0, side: "lower" };
  if (L === "M") return { v: SHAFT_M[mi], side: "lower" };
  if (L === "N") return { v: SHAFT_N[mi], side: "lower" };
  const base = L === "P" ? P_MAIN[mi] : FINE_RZ[L]?.[fi];
  if (base === undefined) fail(`축 기본 편차 ${l}는 없습니다.`);
  if (base === null) fail(`기본 편차 ${l}는 ${size} mm 범위에 규정이 없습니다.`);
  return { v: base as number, side: "lower" };
}

const CODE_RE = /^(JS|js|[A-Z]{1,2}|[a-z]{1,2})(01|0|1[0-8]|[1-9])$/;

/** "H7", "g6", "JS9" 해석 */
export function parseCode(code: string): { letter: string; grade: Grade; kind: "hole" | "shaft" } {
  const m = CODE_RE.exec(code.trim());
  if (!m) return fail(`공차 기호 "${code}"를 해석할 수 없습니다. 예: H7, g6`);
  const letter = m[1], grade = m[2] as Grade;
  const kind = letter === letter.toUpperCase() ? "hole" : "shaft";
  const list = kind === "hole" ? HOLE_LETTERS : SHAFT_LETTERS;
  if (!list.includes(letter)) fail(`기본 편차 "${letter}"는 없습니다.`);
  return { letter, grade, kind };
}

/** 공차역 계산. 예: tolerance(20, "K7") → { upper: 6, lower: -15 } */
export function tolerance(size: number, code: string): Deviation {
  const { letter, grade, kind } = parseCode(code);
  const it = itValue(grade, size);
  if (letter === "JS" || letter === "js")
    return { upper: r3(it / 2), lower: r3(-it / 2), it, fundamental: r3(it / 2), fundamentalIs: "symmetric", kind, letter, grade, size };
  const f = isLarge(size)
    ? largeFundamental(letter, kind, size)
    : kind === "hole" ? holeFundamental(letter, grade, size) : shaftFundamental(letter, grade, size);
  const upper = f.side === "upper" ? f.v : f.v + it;
  const lower = f.side === "lower" ? f.v : f.v - it;
  return { upper: r3(upper), lower: r3(lower), it, fundamental: f.v, fundamentalIs: f.side, kind, letter, grade, size };
}

export type FitType = "clearance" | "transition" | "interference";
export const FIT_NAME: Record<FitType, string> = { clearance: "헐거운 끼워맞춤", transition: "중간 끼워맞춤", interference: "억지 끼워맞춤" };

export interface FitResult {
  hole: Deviation;
  shaft: Deviation;
  /** 최대 틈새 µm (음수면 최소 죔새) */
  maxClearance: number;
  /** 최소 틈새 µm (음수면 최대 죔새) */
  minClearance: number;
  type: FitType;
}

/** 끼워맞춤. 예: fit(25, "H7/g6") */
export function fit(size: number, spec: string): FitResult {
  const parts = spec.replace(/\s/g, "").split("/");
  if (parts.length !== 2) fail('끼워맞춤은 "H7/g6"처럼 구멍/축으로 입력하세요.');
  const hole = tolerance(size, parts[0]);
  const shaft = tolerance(size, parts[1]);
  if (hole.kind !== "hole" || shaft.kind !== "shaft") fail("구멍은 대문자, 축은 소문자로 입력하세요(예: H7/g6).");
  const maxClearance = r3(hole.upper - shaft.lower);
  const minClearance = r3(hole.lower - shaft.upper);
  const type: FitType = minClearance >= 0 ? "clearance" : maxClearance <= 0 ? "interference" : "transition";
  return { hole, shaft, maxClearance, minClearance, type };
}

/** 한계 치수(mm) */
export const limits = (d: Deviation) => ({ max: r3(d.size + d.upper / 1000) , min: r3(d.size + d.lower / 1000) });

/** 시험용: 표 데이터(옮겨 적기 오류 검사) */
export const TABLES = { IT_L, DG_L, MNP_L, RU_L, IT, DELTA, FINE_AC, MAIN_DG, FINE_RZ, P_MAIN, HOLE_J, K_BASE, M_BASE, N_BASE, SHAFT_K47, SHAFT_M, SHAFT_N };
