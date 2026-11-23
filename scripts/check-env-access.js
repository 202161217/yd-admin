#!/usr/bin/env node
/**
 * env-access guard
 *
 * 背景：`import.meta.env` 只由 Vite / Vitest 注入。库产物被纯 Node（SSR、脚本、
 * webpack 消费方）直接 import 时它是 `undefined`，任何 `import.meta.env.X`
 * 属性访问都会在**模块求值阶段**抛 TypeError —— 整个包导入即崩，而不是某个
 * 功能降级。2026-11-22 实测：修复前 `import('./dist/index.js')` 直接报
 * `Cannot read properties of undefined (reading 'DEV')`，13 个入口无一可用，
 * 而文档已声明 SSR 兼容（table「首帧 / SSR 下…不会白屏」）。
 *
 * 规则（零容忍，无基线）：
 *   A. `src/**` 中不得出现裸访问 `import.meta.env.X` —— 必须写成
 *      `import.meta.env?.X`（Vite 的 define 正则显式支持可选链，构建期仍能
 *      静态折叠；纯 Node 下短路为 undefined，不抛错）；
 *   B. 不允许通过 `(import.meta.env as ...)` / `(import.meta.env ?? {})`
 *      之类先整体取出再取属性的写法 —— 那会把 env 对象固化进产物，
 *      丢失 `import.meta.env.X` 的静态替换，消费者无法再注入自己的值。
 *
 * 注释与字符串里的提及不算（先剥离注释，再匹配）。
 *
 * 用法：node scripts/check-env-access.js
 */
import { readFileSync, readdirSync } from "node:fs";
import { resolve, join, relative } from "node:path";

const root = resolve(import.meta.dirname, "..");
const srcDir = join(root, "src");

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? walk(p) : /\.(ts|vue)$/.test(p) ? [p] : [];
  });
}

/** 剥离块注释与行注释，避免注释中的示例代码被误判 */
function stripComments(code) {
  return code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
}

/** 裸属性访问：import.meta.env.X（其后不是 `?.`） */
const BARE = /import\.meta\.env\.(?!\$)/g;
/** 整体取对象后再访问的变体 */
const WHOLE = /\(\s*import\.meta\.env\s*(?:as\s+[\s\S]*?)?\)\s*(?:\?\?|\|\|)/g;

const violations = [];
for (const file of walk(srcDir)) {
  const code = stripComments(readFileSync(file, "utf8"));
  const lines = code.split("\n");
  lines.forEach((line, i) => {
    if (BARE.test(line)) {
      violations.push(
        `${relative(root, file)}:${i + 1} 裸 import.meta.env.X → 改为 import.meta.env?.X`,
      );
    }
    BARE.lastIndex = 0;
    if (WHOLE.test(line)) {
      violations.push(
        `${relative(root, file)}:${i + 1} 整体取出 import.meta.env → 会丢失构建期静态替换，改回逐点 import.meta.env?.X`,
      );
    }
    WHOLE.lastIndex = 0;
  });
}

if (violations.length > 0) {
  console.error(`✖ env-access: ${violations.length} 处不安全访问`);
  for (const v of violations) console.error(`  ${v}`);
  console.error("\n原因：import.meta.env 在纯 Node 下是 undefined，裸属性访问会让 dist 导入即崩。");
  process.exit(1);
}
console.log("✔ env-access: 全部 import.meta.env 访问均为可选链，纯 Node 可安全导入");
