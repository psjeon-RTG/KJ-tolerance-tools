/** 분해도용 원형 번호(①~N) 배치 계산. 단위 pt. */
export const MM_TO_PT = 72 / 25.4;
export const NUM_MAX = 200;
export const PER_ROW = 10;

export interface NumberCircle {
  n: number;
  left: number;
  top: number;
  size: number;
  fontSize: number;
}

/** 지름(pt)과 자릿수로 글자 크기. 8 mm(22.7 pt) → 11 pt, 3자리는 줄임. */
export function circleFontSize(diameterPt: number, digits: number): number {
  const k = digits >= 3 ? 0.36 : 0.48;
  return Math.max(4, Math.round(diameterPt * k * 2) / 2);
}

/** 1~count를 슬라이드 가운데에 줄당 PER_ROW개로 배치. */
export function layoutNumberCircles(
  count: number,
  diameterMm: number,
  slide: { width: number; height: number },
): NumberCircle[] {
  if (!Number.isInteger(count) || count < 1 || count > NUM_MAX) throw new Error(`개수는 1~${NUM_MAX} 정수로 입력하세요.`);
  if (!(diameterMm >= 3 && diameterMm <= 30)) throw new Error("지름은 3~30 mm로 입력하세요.");
  const d = diameterMm * MM_TO_PT;
  const gap = d * 0.25;
  const cols = Math.min(count, PER_ROW);
  const rows = Math.ceil(count / PER_ROW);
  const w = cols * d + (cols - 1) * gap;
  const h = rows * d + (rows - 1) * gap;
  const x0 = (slide.width - w) / 2;
  const y0 = (slide.height - h) / 2;
  const r2 = (v: number) => Math.round(v * 100) / 100;
  return Array.from({ length: count }, (_, i) => ({
    n: i + 1,
    left: r2(x0 + (i % PER_ROW) * (d + gap)),
    top: r2(y0 + Math.floor(i / PER_ROW) * (d + gap)),
    size: r2(d),
    fontSize: circleFontSize(d, String(i + 1).length),
  }));
}
