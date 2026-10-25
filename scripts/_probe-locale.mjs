#!/usr/bin/env node
/**
 * 一次性探针（D1 衍生滚动项）：量化 locale 数据在根入口入场成本中的占比。
 * 见 docs/reviews/OPTIMIZATION_PLAN_2026-10-24.md T3.3「locale 按需加载探查」。
 *
 * 已知事实：src/locales/index.ts 用 `import.meta.glob("./langs/*.json", { eager: true })`
 * 在模块初始化时全量急切加载三语言（各 ~31KB，源合计 ~93KB）。
 *
 * 方法：与 _probe-treeshake.mjs 同构——临时目录内以 node_modules 形态放置 dist，
 * 打「仅 import YdButton」的最小入口；在产物中对每个语言对象做花括号配对，
 * 精确测量其在 minified 产物中的字节跨度。
 *
 * 运行：node scripts/_probe-locale.mjs
 */
import {
  cpSync,
  mkdirSync,
  rmSync,
  writeFileSync,
  readdirSync,
  readFileSync,
  statSync,
} from "node:fs";
import { join, resolve, isAbsolute } from "node:path";
import { tmpdir } from "node:os";

const repo = resolve(import.meta.dirname, "..");
const tmp = join(tmpdir(), "yd-locale-probe");
const pkgDir = join(tmp, "node_modules", "yd-admin");

rmSync(tmp, { recursive: true, force: true });
mkdirSync(pkgDir, { recursive: true });
cpSync(join(repo, "dist"), join(pkgDir, "dist"), { recursive: true });
cpSync(join(repo, "package.json"), join(pkgDir, "package.json"));
writeFileSync(
  join(tmp, "e1.js"),
  `import { YdButton } from "yd-admin"; export const A = YdButton;`,
);

const { build } = await import("vite");
const outDir = join(tmp, "out-e1");
await build({
  root: tmp,
  logLevel: "silent",
  build: {
    outDir,
    target: "esnext",
    lib: { entry: join(tmp, "e1.js"), formats: ["es"] },
    rolldownOptions: {
      // 与 _probe-treeshake.mjs 同口径：裸包名（vue 等）external，
      // 绝对路径（node_modules 里的 yd-admin dist）不算 external
      external: (id) => !id.startsWith(".") && !isAbsolute(id) && !id.startsWith("yd-admin"),
    },
  },
});

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? walk(p) : /\.(js|mjs|cjs)$/.test(p) ? [p] : [];
  });

let code = "";
for (const p of walk(outDir)) code += readFileSync(p, "utf8");
const total = walk(outDir).reduce((n, p) => n + statSync(p).size, 0);
console.log(`e1 产物总大小：${(total / 1024).toFixed(1)} KB\n`);

// ── 差分构建法（最严谨）：找到 dist 中的 locales chunk（含三语言数据），
//    在临时副本里把它替换为「导出同名符号的空 stub」后重新打包 e1，
//    产物体积差 = 该 chunk 对入场成本的净贡献（含少量同 chunk 的共置代码，如实报告）。
const distDir = join(pkgDir, "dist");
const localesChunk = walk(distDir).find((p) => {
  const s = readFileSync(p, "utf8");
  return /langs|locales/.test(p) && /filterStartsWith|上一页/.test(s);
});
let deltaKB = null;
if (localesChunk) {
  const chunkSrc = readFileSync(localesChunk, "utf8");
  // 提取该 chunk 的导出符号：export { a as x, b, c }
  const names = new Set();
  for (const m of chunkSrc.matchAll(/export\s*\{([^}]+)\}/g)) {
    for (const part of m[1].split(",")) {
      const seg = part
        .trim()
        .split(/\s+as\s+/)
        .pop()
        ?.trim();
      if (seg && /^[\w$]+$/.test(seg)) names.add(seg);
    }
  }
  if (names.size > 0) {
    const exports = [...names].map((n) => `__stub as ${n}`).join(", ");
    writeFileSync(localesChunk, `const __stub = {};\nexport { ${exports} };\n`);
    const outDir2 = join(tmp, "out-e1-nolocale");
    await build({
      root: tmp,
      logLevel: "silent",
      build: {
        outDir: outDir2,
        target: "esnext",
        lib: { entry: join(tmp, "e1.js"), formats: ["es"] },
        rolldownOptions: {
          external: (id) => !id.startsWith(".") && !isAbsolute(id) && !id.startsWith("yd-admin"),
        },
      },
    });
    const total2 = walk(outDir2).reduce((n, p) => n + statSync(p).size, 0);
    deltaKB = (total - total2) / 1024;
    console.log(
      `stub 掉 locales chunk（导出符号 ${names.size} 个）后重建：${(total2 / 1024).toFixed(1)} KB`,
    );
    console.log(
      `\n结论：locales chunk 对入场成本的净贡献 = ${deltaKB.toFixed(1)} KB / ${(total / 1024).toFixed(1)} KB = ` +
        `${((deltaKB / (total / 1024)) * 100).toFixed(0)}%。`,
    );
    console.log(
      `若仅装当前语言（另两语言动态 import 懒注册），入场成本预计可降约 ${((deltaKB * 2) / 3).toFixed(0)} KB` +
        `（chunk 内含少量共置代码，此为上界估计）。`,
    );
  } else {
    console.log("locales chunk 未解析出 export 符号，差分构建跳过");
  }
} else {
  console.log("未找到 locales chunk，差分构建跳过");
}
console.log(`\n探针产物：${tmp}（系统临时目录）`);
