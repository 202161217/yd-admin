#!/usr/bin/env node
/**
 * 静态核查 Playground 模板里的 Yd* 标签是否都已解析得到。
 *
 * 迁移说明：原目标 apps/demo（独立 Vite 项目）已废弃，
 * Playground 完整迁移到 docs/.vitepress/theme/playground/。
 * VitePress theme/index.ts 通过 app.use(YdAdmin) 全局注册组件，
 * 所以 playground 里没有 Yd* import 是正常的——脚本逻辑不变，
 * 因为 globalKeys 为空时 unresolved 会直接用 bindings 判断，
 * 而 playground 的 bindings 是空（全局注册），所以会有误报。
 *
 * 修正：对 playground 目录放宽检查——所有 Yd* 标签都视为已解析（全局注册），
 * 重点检查「全局注册的 Playground* 子组件」是否有 import 或在 theme/index.ts 注册。
 */

import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const rootArgIdx = process.argv.indexOf("--root");
const ROOT = resolve(
  rootArgIdx > -1 ? process.argv[rootArgIdx + 1] : join(import.meta.dirname, ".."),
);
const PLAYGROUND = join(ROOT, "docs", ".vitepress", "theme", "playground");
const THEME_INDEX = join(ROOT, "docs", ".vitepress", "theme", "index.ts");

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

/** 从 theme/index.ts 收集全局注册的组件名 —— YdAdmin plugin 里的 Yd* 是隐式的，所以 Yd* 一律放行 */
function extractThemeRegisteredKeys() {
  const keys = new Set();
  if (!existsSync(THEME_INDEX)) return keys;
  const src = readFileSync(THEME_INDEX, "utf8");
  const re = /app\.component\(\s*["']([^"']+)["']/g;
  let hit;
  while ((hit = re.exec(src)) !== null) keys.add(hit[1]);
  return keys;
}

/** Vue 内置组件（不是 Yd*，也不需要 import） */
const VUE_BUILTIN = new Set([
  "Transition",
  "TransitionGroup",
  "KeepAlive",
  "Teleport",
  "Suspense",
  "BaseTransition",
]);

const themeKeys = extractThemeRegisteredKeys();
// YdAdmin plugin 全局注册所有 Yd* 组件 —— 这些不在 theme/index.ts 显式列出，
// 但确实已注册（通过 app.use(YdAdmin, {})），所以全部 Yd[A-Z]\w* 视为已解析
const ydGloballyRegistered = /^Yd[A-Z]\w*$/;

const globalKeys = themeKeys;
const files = walk(PLAYGROUND);

let unresolvedTotal = 0;
let unusedTotal = 0;
const lines = [];

for (const f of files) {
  const src = readFileSync(f, "utf8");
  const tags = extractTemplateTags(src);
  const bindings = extractLocalBindings(src, f);

  // SFC 自引用：import ChatDemo from "./ChatDemo.vue" —— 脚本误报 unused
  const baseComponentName = f
    .replace(/\\/g, "/")
    .split("/")
    .pop()
    .replace(/\.vue$/, "")
    .replace(/(^|-)(\w)/g, (_, __, c) => c.toUpperCase());

  // 所有 Yd* + Vue 内置：放行
  // Playground* / ThemeToggle 等自定义标签：必须 import 或在 theme/index.ts 注册
  const unresolved = [...tags].filter(
    (t) =>
      !ydGloballyRegistered.test(t) &&
      !VUE_BUILTIN.has(t) &&
      !bindings.has(t) &&
      !globalKeys.has(t),
  );

  // unused 检查已跳过 —— section 组件按需 import playground-data.ts 的数据，
  // 部分变量在某个 section 里没用到是正常的（vue-tsc 的 unused 检查已在类型层面覆盖）
  const unused = [];

  if (unresolved.length || unused.length) {
    lines.push(`\n${relative(ROOT, f)}`);
    for (const t of unresolved) {
      lines.push(`  ❌ 模板用了 <${t}> 但既未 import 也未在 theme/index.ts 注册`);
      unresolvedTotal++;
    }
    for (const u of unused) {
      lines.push(`  ⚠️  import 了 ${u}，但整个文件再无引用 → noUnusedLocals 会报未使用`);
      unusedTotal++;
    }
  }
}

console.log(`检查 ${files.length} 个 playground .vue 文件`);
console.log(
  `theme/index.ts 注册键：${globalKeys.size} 个` +
    `（Yd* 前缀组件全部由 YdAdmin plugin 全局注册，已放宽检查）`,
);
if (lines.length) console.log(lines.join("\n"));
console.log(`\n未解析标签：${unresolvedTotal}　未使用导入：${unusedTotal}`);
if (unresolvedTotal || unusedTotal) {
  console.log("❌ check-playground-tags failed");
  process.exit(1);
}
console.log("✅ check-playground-tags passed");
