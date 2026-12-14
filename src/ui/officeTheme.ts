import { themeVars } from "../core/theme";

/** Office 테마(밝게/어둡게)에 맞춰 CSS 변수 설정 */
export function applyTheme() {
  const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  let theme: Office.OfficeTheme | undefined;
  try {
    theme = Office.context?.officeTheme;
  } catch {
    theme = undefined;
  }
  const vars = themeVars(theme, prefersDark);
  const root = document.documentElement;
  for (const [k, v] of Object.entries(vars)) {
    if (k.startsWith("--")) root.style.setProperty(k, String(v));
  }
  root.dataset.theme = vars.dark ? "dark" : "light";
}
