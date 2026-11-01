/**
 * 样式依赖闭包核心 —— build-styles.mjs（生成 dist/styles/* 与 style-map.generated.ts）
 * 与 check-registration.js 检查项 5（清单新鲜度）共用的唯一实现。
 *
 * 模型：
 *   - 组件宇宙 = scripts/lib/component-registry.mjs 的 discoverAllNamedComponents()
 *     （公开 + 内部件；CSS 闭包必须含内部件，否则 menu 渲染的子件会缺样式）
 *   - ownCss(file) = SFC 里的 `import "./x.css"` + 内联 `<style>` 块（login/markdown/tree-select 三处）
 *   - deps(file) = 注释剥离后的源码里出现的 Yd* 组件名（<YdX / h(YdX / resolveComponent("YdX")
 *     / 任何引号形式）+ 对宇宙内组件文件的 import（覆盖 h(局部别名) 渲染）
 *   - 闭包 = 依赖后序 DFS，收集每个节点「有自有 CSS 才存在」的产物文件名
 *
 * 设计取向：**宁可多带不可漏带**。假阳性（多带一个 css 文件）只是几 KB 冗余，
 * 假阴性（漏带）是消费者侧静默视觉破损。
 */
import { existsSync, readFileSync } from "fs";
import { dirname, resolve } from "path";
import {
  COMP_ROOT,
  collectExportedNames,
  discoverAllNamedComponents,
  resolveSpec,
} from "./component-registry.mjs";

/** resolver 里除 Yd* 之外的命令式服务别名 → 承载样式的组件名 */
export const STYLE_ALIASES = {
  Message: "YdMessage",
  Notification: "YdNotification",
  Notice: "YdNotification",
};

/** PascalCase → kebab（YdTableColumn → table-column） */
export function kebab(name) {
  return name
    .replace(/^Yd/, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1-$2")
    .toLowerCase();
}

/** 剥离注释（块 / 行 / HTML），避免 JSDoc 示例里的 <YdButton> 污染依赖扫描 */
function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^[ \t]*\/\/.*$/gm, "")
    .replace(/<!--[\s\S]*?-->/g, "");
}

/** 组件自有 CSS：文件导入（按声明顺序）+ 内联 <style> 块 */
export function collectOwnCss(file, src) {
  const files = [];
  for (const m of src.matchAll(/import\s*["'](\.[^"']*\.css)["']/g)) {
    const p = resolveSpec(file, m[1]);
    if (p && existsSync(p)) files.push(p);
  }
  const inline = [];
  for (const m of src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
    const content = m[1].trim();
    if (content) inline.push(content);
  }
  return { files, inline };
}

/** 组件依赖的宇宙内组件名（有序去重，排除自身） */
export function scanDeps(file, src, universe, self) {
  const found = [];
  const add = (n) => {
    if (n && n !== self && universe.has(n) && !found.includes(n)) found.push(n);
  };
  const clean = stripComments(src);
  // 模板标签 / h() 调用 / resolveComponent / 任意引号形式（:is="'YdX'" 等）
  for (const m of clean.matchAll(
    /(?:<|h\(\s*|resolveComponent\(\s*|["'])(Yd[A-Z][A-Za-z0-9_]*)/g,
  )) {
    add(m[1]);
  }
  // 局部别名渲染：import Foo from "./foo.vue" —— foo.vue 声明的 Yd 名
  for (const m of clean.matchAll(/import\s+([A-Za-z0-9_]+)\s+from\s*["'](\.[^"']+)["']/g)) {
    const target = resolveSpec(file, m[2]);
    if (!target) continue;
    for (const [name, f] of universe) {
      if (f === target) add(name);
    }
  }
  return found;
}

/**
 * 全库样式模型。返回：
 *   universe  Map<name, file>
 *   deps      Map<name, string[]>          依赖组件名（直接）
 *   own       Map<name, { files, inline }> 自有 CSS 来源
 *   cssOf     Map<name, string>            自有产物的最终 CSS（无自有 CSS 则无键）
 */
export function buildStyleModel() {
  const universe = discoverAllNamedComponents();
  const deps = new Map();
  const own = new Map();
  const cssOf = new Map();
  for (const [name, file] of universe) {
    let src = "";
    try {
      src = readFileSync(file, "utf-8");
    } catch {
      continue;
    }
    deps.set(name, scanDeps(file, src, universe, name));
    const o = collectOwnCss(file, src);
    own.set(name, o);
    if (o.files.length || o.inline.length) {
      const parts = o.files.map((p) => readFileSync(p, "utf-8").trimEnd()).concat(o.inline);
      cssOf.set(name, parts.join("\n\n"));
    }
  }
  return { universe, deps, own, cssOf };
}

/**
 * 组件的样式产物文件闭包（依赖优先的后序，去重）。
 * 只含「有自有 CSS」的节点 —— 中间层（纯逻辑组件）自然消解。
 */
export function closureFiles(name, deps, cssOf, seen = new Set()) {
  const out = [];
  const visit = (n) => {
    if (seen.has(n)) return;
    seen.add(n);
    for (const d of deps.get(n) ?? []) visit(d);
    if (cssOf.has(n)) out.push(n);
  };
  visit(name);
  return out;
}

/** 期望的 style-map：Map<公开名或别名承载名, 产物文件名[]> */
export function computeExpectedMap(model, exportedNames) {
  const expected = new Map();
  const targets = new Set([...exportedNames, ...Object.values(STYLE_ALIASES)]);
  for (const name of targets) {
    const files = closureFiles(name, model.deps, model.cssOf).map((n) => `${kebab(n)}.css`);
    if (files.length) expected.set(name, files);
  }
  return expected;
}

/**
 * 检查项 5：style-map.generated.ts 是否与重算结果一致。
 * 返回问题列表（空 = 新鲜）。
 */
export function verifyStyleMap() {
  const problems = [];
  const generatedPath = resolve(COMP_ROOT, "..", "resolver", "style-map.generated.ts");
  if (!existsSync(generatedPath)) {
    return ["src/resolver/style-map.generated.ts 不存在 —— 先跑 `pnpm styles:build`"];
  }
  const src = readFileSync(generatedPath, "utf-8");
  const actual = new Map();
  // ⚠️ 解析必须对格式化不敏感 —— `vp fmt` 会改写生成文件（2026-11-02 实测）：
  //   ① 去掉属性名引号：`"YdAffix": [...]` → `YdAffix: [...]`
  //   ② 长数组拆成多行
  //   ③ 逗号后补空格
  // 曾按「带引号 + 单行」解析，导致 137 条全部误报漂移。这里统一用
  // 「可选引号的键 + 任意空白 + 跨行数组」匹配，并对每项 trim 去引号。
  for (const m of src.matchAll(/["']?([A-Za-z0-9_]+)["']?\s*:\s*\[([^\]]*)\]/g)) {
    actual.set(
      m[1],
      m[2]
        .split(",")
        .map((s) => s.trim().replace(/^["']|["']$/g, ""))
        .filter(Boolean),
    );
  }
  // 用**实时**的 barrel 导出集比对（而不是生成文件里的快照）：
  // 新增/删除公开组件时，实时刻比旧生成文件，漂移立刻暴露。
  const model = buildStyleModel();
  const expected = computeExpectedMap(model, collectExportedNames());
  for (const [name, files] of expected) {
    if (!actual.has(name)) {
      problems.push(
        `style-map 缺少 ${name}（应有 ${files.join(", ")}）—— 跑 \`pnpm styles:build\``,
      );
    } else if (JSON.stringify(actual.get(name)) !== JSON.stringify(files)) {
      problems.push(
        `style-map 的 ${name} 闭包漂移：生成=${JSON.stringify(actual.get(name))} 重算=${JSON.stringify(files)} —— 跑 \`pnpm styles:build\``,
      );
    }
  }
  for (const name of actual.keys()) {
    if (!expected.has(name)) {
      problems.push(
        `style-map 多出 ${name}（已无样式闭包或不再是公开组件）—— 跑 \`pnpm styles:build\``,
      );
    }
  }
  return problems;
}
