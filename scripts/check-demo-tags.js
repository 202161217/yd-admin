#!/usr/bin/env node
/**
 * 静态核查 demo 模板里的 Yd* 标签是否都已解析得到（不依赖 vue-tsc / shell）。
 *
 * 背景：apps/demo 长期不在任何类型检查覆盖内。模板里写了 `<YdCopilot>` 但
 * `<script setup>` 没导入、`GlobalComponents` 里也没有 `YdCopilot` 键时，
 * `vue-tsc` 会报 `Property 'YdCopilot' does not exist`——但这种错误只能靠
 * 跑 vue-tsc 发现。本脚本用纯文本方式把「会报错的那类」提前抓出来。
 *
 * 判据：
 *   模板中出现的 Yd[A-Z]\w* 标签
 *   ⊆ (script 中 import 的 Yd* 绑定) ∪ (components.d.ts 里声明的 Yd* 键)
 *   否则 = 未解析标签（vue-tsc 必报）。
 *
 * 另报：import 了但模板未用的 Yd* → 若 tsconfig 开 noUnusedLocals 会报
 *   `'YdXxx' is declared but its value is never read.`
 *
 * 用法：node scripts/check-demo-tags.js [--root <repo>]
 * 退出码：0 = 无问题；1 = 有未解析标签或未使用导入
 */

import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const rootArgIdx = process.argv.indexOf("--root");
const ROOT = resolve(
  rootArgIdx > -1 ? process.argv[rootArgIdx + 1] : join(import.meta.dirname, ".."),
);
const DEMO = join(ROOT, "apps/demo");

/** 递归收集 .vue 文件 */
function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) {
      if (name === "node_modules" || name === "dist") continue;
      walk(p, out);
    } else if (name.endsWith(".vue")) {
      out.push(p);
    }
  }
  return out;
}

/**
 * 从 <template> 段抽取所有 PascalCase 标签名。
 *
 * ⚠️ 不能写 `<template>([\s\S]*)<\/template>`（贪婪）：
 * SFC 模板内部有大量 `<template #slot>` / `</template>` 对，
 * 贪婪匹配会一路吃到**最后一个** `</template>`，把 `<script>` 区也卷进扫描范围
 * → 对「script 里写了但模板没用」的名字误报未解析（2026-09-29 实证）。
 *
 * 正解：顶层 `<template>` 与 `</template>` 都写在**行首（column 0）**，
 * 用带 `m` 标志的锚定正则配对。
 */
function extractTemplateTags(source) {
  const m = source.match(/^<template(?:\s[^>]*)?>([\s\S]*?)^<\/template>/m);
  const tpl = m ? m[1] : source; // 无顶层 template 时退化为全文
  const tags = new Set();
  // 只认「元素起始」形态：<Name> / <Name/> / <Name ...>；排除注释与表达式里的 `<`
  const re = /<([A-Z][A-Za-z0-9]*)(?=[\s/>])/g;
  let hit;
  while ((hit = re.exec(tpl)) !== null) {
    const at = hit.index;
    // 落在 HTML 注释里则以注释起始为准，跳过
    const commentStart = tpl.lastIndexOf("<!--", at);
    const commentEnd = tpl.lastIndexOf("-->", at);
    if (commentStart > commentEnd) continue;
    tags.add(hit[1]);
  }
  return tags;
}

/** 抽取 <script setup> 里的具名 import 绑定 + 局部组件（defineOptions.name / 文件同名） */
function extractLocalBindings(source, filePath) {
  const bindings = new Set();
  const scriptMatch = source.match(/<script[^>]*>([\s\S]*?)<\/script>/);
  const script = scriptMatch ? scriptMatch[1] : source;

  // import { A, B as C } from "..."
  const importRe = /import\s+(?:type\s+)?\{([^}]*)\}\s*from\s*["'][^"']+["']/g;
  let hit;
  while ((hit = importRe.exec(script)) !== null) {
    for (const piece of hit[1].split(",")) {
      const name = piece
        .trim()
        .split(/\s+as\s+/)
        .pop()
        ?.trim();
      if (name) bindings.add(name);
    }
  }
  // import Default from "..."  /  import Default, { ... } from "..."
  const defaultRe = /import\s+(?:type\s+)?([A-Z][A-Za-z0-9]*)\s*(?:,|from)/g;
  while ((hit = defaultRe.exec(script)) !== null) bindings.add(hit[1]);

  // 本地同名组件（SFC 自身可作为 <FileName /> 使用）
  const base = filePath
    .replace(/\\/g, "/")
    .split("/")
    .pop()
    .replace(/\.vue$/, "");
  bindings.add(base.replace(/(^|-)(\w)/g, (_, __, c) => c.toUpperCase()));
  return bindings;
}

/** 读 apps/demo/components.d.ts 里 GlobalComponents 声明的键 */
function extractGlobalComponentKeys() {
  const dts = join(DEMO, "components.d.ts");
  if (!existsSync(dts)) return new Set();
  const src = readFileSync(dts, "utf8");
  const keys = new Set();
  const re = /^\s*([A-Z][A-Za-z0-9]*)\s*:/gm;
  let hit;
  while ((hit = re.exec(src)) !== null) keys.add(hit[1]);
  return keys;
}

const globalKeys = extractGlobalComponentKeys();
const files = walk(join(DEMO, "src"));

let unresolvedTotal = 0;
let unusedTotal = 0;
const lines = [];

for (const f of files) {
  const src = readFileSync(f, "utf8");
  const tags = extractTemplateTags(src);
  const bindings = extractLocalBindings(src, f);

  const ydTags = [...tags].filter((t) => /^Yd[A-Z]/.test(t));
  const ydBindings = new Set([...bindings].filter((b) => /^Yd[A-Z]/.test(b)));

  // 模板里用了、但既没 import 也没被 components.d.ts 声明 → vue-tsc 必报
  const unresolved = ydTags.filter((t) => !bindings.has(t) && !globalKeys.has(t));

  // 导入了、但整个文件（含 script）都没再出现 → noUnusedLocals 会报未使用
  // 用词边界计次，避免 `YdButton` 因 `YdButtonGroup` 而误判为已用
  const unused = [...ydBindings].filter((b) => {
    const re = new RegExp(`\\b${b}\\b`, "g");
    const count = (src.match(re) || []).length;
    return count <= 1; // 只出现在 import 本身
  });

  if (unresolved.length || unused.length) {
    lines.push(`\n${relative(ROOT, f)}`);
    for (const t of unresolved) {
      lines.push(`  ❌ 模板用了 <${t}> 但既未 import 也未被 components.d.ts 声明 → vue-tsc 必报`);
      unresolvedTotal++;
    }
    for (const u of unused) {
      lines.push(`  ⚠️  import 了 ${u}，但整个文件再无引用 → noUnusedLocals 会报未使用`);
      unusedTotal++;
    }
  }
}

console.log(`检查 ${files.length} 个 demo .vue 文件`);
console.log(
  `components.d.ts 声明键：${globalKeys.size} 个（其中 Yd* 前缀 ${
    [...globalKeys].filter((k) => /^Yd[A-Z]/.test(k)).length
  } 个）`,
);
if (lines.length) console.log(lines.join("\n"));
console.log(`\n未解析标签：${unresolvedTotal}　未使用导入：${unusedTotal}`);
if (unresolvedTotal || unusedTotal) {
  console.log("❌ check-demo-tags failed");
  process.exit(1);
}
console.log("✅ check-demo-tags passed");
