/**
 * Office 테마 색 → 작업창 CSS 변수.
 * 시험판에서 다크 테마일 때 글자가 안 보이던 문제를 해결하기 위해
 * 배경색 밝기를 기준으로 글자·보조색을 다시 계산한다.
 */
export interface OfficeThemeColors {
  bodyBackgroundColor?: string;
  bodyForegroundColor?: string;
  controlBackgroundColor?: string;
  controlForegroundColor?: string;
}

export interface ThemeVars {
  "--bg": string;
  "--fg": string;
  "--control-bg": string;
  "--control-fg": string;
  "--muted": string;
  "--accent": string;
  "--accent-fg": string;
  "--border": string;
  dark: boolean;
}

const LIGHT: ThemeVars = {
  "--bg": "#ffffff",
  "--fg": "#1f1f1f",
  "--control-bg": "#ffffff",
  "--control-fg": "#1f1f1f",
  "--muted": "#5c5c5c",
  "--accent": "#003366",
  "--accent-fg": "#ffffff",
  "--border": "#c8c8c8",
  dark: false,
};

const DARK: ThemeVars = {
  "--bg": "#262626",
  "--fg": "#f0f0f0",
  "--control-bg": "#333333",
  "--control-fg": "#f0f0f0",
  "--muted": "#bdbdbd",
  "--accent": "#5b9bd5",
  "--accent-fg": "#101010",
  "--border": "#5a5a5a",
  dark: true,
};

/** "#RGB" / "#RRGGBB" → [r,g,b] (0~255). 형식이 틀리면 null. */
export function parseHex(color: string | undefined): [number, number, number] | null {
  if (!color) return null;
  let h = color.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(h)) h = h.split("").map((c) => c + c).join("");
  if (!/^[0-9a-f]{6}$/i.test(h)) return null;
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

/** WCAG 2.x 상대 휘도(0~1). */
export function relativeLuminance([r, g, b]: [number, number, number]): number {
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG 대비비(1~21). */
export function contrastRatio(a: string, b: string): number {
  const ca = parseHex(a);
  const cb = parseHex(b);
  if (!ca || !cb) return 1;
  const la = relativeLuminance(ca);
  const lb = relativeLuminance(cb);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Office 테마 색으로 CSS 변수를 만든다.
 * - 배경 휘도 < 0.4 → 다크 기본값을 바탕으로 함
 * - Office가 준 글자색이 배경과 대비 4.5 미만이면(WCAG AA) 기본 글자색으로 바꿈
 * - 테마 정보가 없으면 prefersDark 값으로 결정
 */
export function themeVars(theme: OfficeThemeColors | undefined, prefersDark = false): ThemeVars {
  const bg = parseHex(theme?.bodyBackgroundColor);
  if (!bg) return { ...(prefersDark ? DARK : LIGHT) };

  const dark = relativeLuminance(bg) < 0.4;
  const base = dark ? DARK : LIGHT;
  const bgHex = normalize(theme!.bodyBackgroundColor!);
  const pick = (candidate: string | undefined, against: string, fallback: string) =>
    candidate && parseHex(candidate) && contrastRatio(candidate, against) >= 4.5
      ? normalize(candidate)
      : fallback;

  const controlBg = parseHex(theme?.controlBackgroundColor)
    ? normalize(theme!.controlBackgroundColor!)
    : base["--control-bg"];

  return {
    ...base,
    "--bg": bgHex,
    "--fg": pick(theme?.bodyForegroundColor, bgHex, base["--fg"]),
    "--control-bg": controlBg,
    "--control-fg": pick(theme?.controlForegroundColor, controlBg, base["--control-fg"]),
  };
}

function normalize(color: string): string {
  const c = parseHex(color)!;
  return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
}
