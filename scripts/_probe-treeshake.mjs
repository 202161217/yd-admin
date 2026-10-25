#!/usr/bin/env node
/**
 * 一次性探针（D1 决策门）：实测「根入口」树摇质量。
 * 见 docs/reviews/OPTIMIZATION_PLAN_2026-10-24.md §T0.3 与 AUDIT_2026-10-24.md。
 *
 * 背景：YdAdminResolver 让 unplugin 接入走 `from "yd-admin"` 根入口（resolver/index.ts:40），
 * 根入口的树摇质量从未实测，而它决定 base 分类拆分（557KB 子路径块）是否值得投入。
 *
 * 方法：在系统临时目录内以 node_modules 安装形态放置 dist + package.json
 * （让打包器读到真实 exports / sideEffects），用仓库自带的 vite
 * （catalog 别名到 @voidzero-dev/vite-plus-core，rolldown 内核）打三个最小入口：
 *   e1: 根入口只引 YdButton        —— 最小消费者
 *   e2: 子路径 yd-admin/base 引 Button —— 量化 557KB 主包影响的对照组
 *   e3: 根入口引 Button+Input+Tag   —— 典型轻量页面
 * 统计各产物：体积、幸存组件（defineOptions 的 name 字面量）、被拉入的外部依赖。
 *
 * 运行：node scripts/_probe-treeshake.mjs
 * 注意：dist 为既有构建产物（未重新 pack），用于相对比较足够；结论引用时注明构建日期。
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
const tmp = join(tmpdir(), "yd-treeshake-probe");
const pkgDir = join(tmp, "node_modules", "yd-admin");

rmSync(tmp, { recursive: true, force: true });
mkdirSync(pkgDir, { recursive: true });
cpSync(join(repo, "dist"), join(pkgDir, "dist"), { recursive: true });
cpSync(join(repo, "package.json"), join(pkgDir, "package.json"));

const entries = {
  "e1-root-button": `import { YdButton } from "yd-admin"; export const A = YdButton;`,
  "e2-base-button": `import { YdButton } from "yd-admin/base"; export const A = YdButton;`,
  "e3-root-small-set": `import { YdButton, YdInput, YdTag } from "yd-admin"; export const A = [YdButton, YdInput, YdTag];`,
};
for (const [name, code] of Object.entries(entries)) {
  writeFileSync(join(tmp, `${name}.js`), code);
}

const { build } = await import("vite");

const isBare = (id) => !id.startsWith(".") && !isAbsolute(id);
const results = [];

for (const name of Object.keys(entries)) {
  const outDir = join(tmp, `out-${name}`);
  try {
    await build({
      root: tmp,
      logLevel: "silent",
      build: {
        outDir,
        target: "esnext",
        lib: { entry: join(tmp, `${name}.js`), formats: ["es"] },
        rolldownOptions: {
          // 外部依赖（vue/marked/shiki…）一律 external——本探针只测 yd-admin 自身模块图的树摇；
          // 若 AI 组件链未被摇掉，产物里会留下对应的外部 import（如 "marked"），这本身就是信号。
          external: (id) => isBare(id) && !id.startsWith("yd-admin"),
        },
      },
    });
  } catch (err) {
    console.log(`\n=== ${name} ===\n  BUILD FAILED: ${err.message?.slice(0, 300)}`);
    continue;
  }

  const walk = (dir) =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
      const p = join(dir, e.name);
      return e.isDirectory() ? walk(p) : [p];
    });
  const files = walk(outDir).filter((p) => /\.(js|mjs|cjs)$/.test(p));
  let total = 0;
  let code = "";
  for (const p of files) {
    total += statSync(p).size;
    code += readFileSync(p, "utf8");
  }
  if (files.length === 0)
    console.log(`  [debug] outDir 内容: ${readdirSync(outDir).join(", ") || "(空)"}`);
  const survivors = [
    ...new Set(
      [...code.matchAll(/name:\s*["']Yd[A-Za-z]+["']/g)].map((m) => m[0].match(/Yd[A-Za-z]+/)[0]),
    ),
  ].sort();
  const externals = [
    ...new Set(
      [...code.matchAll(/(?:from|import)\s*["']([^"'.][^"']*)["']/g)]
        .map((m) => m[1])
        .filter((id) => isBare(id) && !id.startsWith("yd-admin") && !id.startsWith("yd-")),
    ),
  ].sort();
  results.push({ name, kb: (total / 1024).toFixed(1), survivors, externals });
  console.log(`\n=== ${name} ===`);
  console.log(`  产物 JS 体积: ${results.at(-1).kb} KB（minified，外部依赖不计入）`);
  console.log(`  幸存组件 (${survivors.length}): ${survivors.join(", ") || "（无）"}`);
  console.log(`  externals pulled in (${externals.length}): ${externals.join(", ") || "(none)"}`);
}

console.log(
  "\n判读：e1 若只幸存 YdButton 及其直接依赖且外部依赖里无 marked/shiki/katex 等 AI 链标记 ⇒ 根入口树摇健康（D1 绿灯）。",
);
console.log(`探针产物目录：${tmp}（临时目录，系统重启自动清理；如需手动清理：rm -rf）`);
