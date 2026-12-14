/** 계산 코어 공통 도우미 */

/** 소수 6자리 반올림(부동소수 잡음 제거) */
export const r6 = (v: number) => Math.round(v * 1e6) / 1e6;

/** 입력 검사: 조건이 거짓이면 메시지로 오류 */
export function need(ok: boolean, msg: string): void {
  if (!ok) throw new Error(msg);
}

/** SVG·HTML 글자 이스케이프 */
export const escXml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
