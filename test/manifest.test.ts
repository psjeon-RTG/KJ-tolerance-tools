import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const xml = readFileSync(new URL("../docs/kj-tolerance.xml", import.meta.url), "utf8");
const testXml = readFileSync(new URL("../docs/kj-fcf-test.xml", import.meta.url), "utf8");
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const BASE = "https://psjeon-rtg.github.io/KJ-tolerance-tools/";

const id = (s: string) => /<Id>([^<]+)<\/Id>/.exec(s)?.[1];

describe("본 애드인 매니페스트", () => {
  it("시험용과 다른 Id를 쓴다(둘을 함께 설치 가능)", () => {
    expect(id(xml)).toMatch(/^[0-9a-f-]{36}$/);
    expect(id(xml)).not.toBe(id(testXml));
  });
  it("버전이 package.json 과 같다", () => {
    const v = /<Version>([^<]+)<\/Version>/.exec(xml)?.[1];
    expect(v).toBe(`${pkg.version}.0`);
  });
  it("작업창 주소가 빌드 결과(docs/app)를 가리킨다", () => {
    const urls = [...xml.matchAll(/https:\/\/[^"]+taskpane\.html/g)].map((m) => m[0]);
    expect(urls.length).toBeGreaterThan(0);
    for (const u of urls) expect(u).toBe(BASE + "app/taskpane.html");
  });
  it("Pages 주소의 저장소 이름 대소문자가 맞다", () => {
    for (const m of xml.matchAll(/https:\/\/psjeon-rtg\.github\.io\/([^/"]+)/g)) {
      expect(m[1]).toBe("KJ-tolerance-tools");
    }
  });
});
