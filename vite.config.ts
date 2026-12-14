import { defineConfig } from "vitest/config";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));

// 작업창 원본은 app/, 빌드 결과는 GitHub Pages가 서빙하는 docs/app/ 에 둔다.
export default defineConfig({
  root: "app",
  base: "./",
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: {
    outDir: "../docs/app",
    emptyOutDir: true,
    // 파일명에 내용 해시를 붙여 Office 캐시로 옛 코드가 남는 문제를 줄인다.
    assetsDir: "assets",
    rollupOptions: {
      input: {
        taskpane: fileURLToPath(new URL("./app/taskpane.html", import.meta.url)),
        fit: fileURLToPath(new URL("./app/fit.html", import.meta.url)),
      },
    },
  },
  test: {
    root: ".",
    include: ["test/**/*.test.ts"],
  },
});
