/** LibreOffice 재계산 도우미(시트 블록 수식 검증) */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, copyFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { JUDGE_COLORS, STYLE, type Block, type Origin } from "../src/core/sheetBlock";

const has = (cmd: string, args: string[]) => {
  try {
    execFileSync(cmd, args, { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
};
export const LO = has("soffice", ["--version"]) && has("python3", ["-I", "-c", "import openpyxl"]);

export interface Sheet { name: string; widths?: number[]; blocks: (Block & { origin: Origin })[] }

/** 블록들을 xlsx로 쓰고 LibreOffice로 재계산한 값 */
export function recalc(sheets: Sheet[], keepAs?: string): Record<string, Record<string, string | number>> {
  const dir = mkdtempSync(join(tmpdir(), "kjblk-"));
  const script = new URL("../scripts/blocks_xlsx.py", import.meta.url).pathname;
  writeFileSync(join(dir, "b.json"), JSON.stringify({ style: STYLE, judge: JUDGE_COLORS, sheets }));
  execFileSync("python3", ["-I", script, "write", join(dir, "b.json"), join(dir, "in.xlsx")]);
  if (keepAs) copyFileSync(join(dir, "in.xlsx"), keepAs);
  mkdirSync(join(dir, "out"));
  execFileSync("soffice", ["--headless", `-env:UserInstallation=file://${dir}/lo`, "--convert-to", "xlsx", "--outdir", join(dir, "out"), join(dir, "in.xlsx")], { stdio: "ignore" });
  execFileSync("python3", ["-I", script, "read", join(dir, "out", "in.xlsx"), join(dir, "v.json")]);
  return JSON.parse(readFileSync(join(dir, "v.json"), "utf8"));
}

