/**
 * 文档守卫 — CI 阻断脚本
 *
 * 1. 覆盖率：每个组件目录（src/components/<category>/<name>/）必须满足以下其一：
 *    a) 存在主文档页 docs/components/<name>.md；
 *    b) 存在子页 docs/components/<name>-*.md（目录型组件，如 chart → chart-bar.md）；
 *    c) 任一文档页以 `Yd<PascalName>` 形式提及该组件。
 * 2. 结构：主文档页必须含属性表标题（`## 属性` 或 `## Props`），
 *    纯函数式 API 组件（Message/Notification 等）在 METHOD_ONLY 白名单中豁免。
 * 3. 单脚本块：每个 md 页面最多一个「顶层」`<script setup>`（不在围栏代码块内）。
 *    VitePress 把整页编译成一个 SFC，而 `@vitepress-code-preview/plugin` 只会把
 *    demo 虚拟模块注入「最后一个」顶层 `<script setup>`；多出来的脚本块会原样留在
 *    模板里，构建期直接报 `Single file component can contain only one <script setup> element`。
 *    注意：写在 `:::demo` 里的 `<script setup>` 在 remark AST 中同样是顶层 html 节点，
 *    一样会被计入 —— 内联 demo 共享页面级脚本，脚本块必须提到页面顶部只写一份。
 */
import { readFileSync, readdirSync } from "fs";
import { resolve, join, relative, sep } from "path";

const ROOT = resolve(import.meta.dirname, "..");
const COMP_ROOT = join(ROOT, "src", "components");
const DOCS_DIR = join(ROOT, "docs", "components");

/** 多页组件：组件名 → 允许作为主页的页面名 */
const PAGE_OVERRIDES = {
  "date-picker": ["date-picker", "date-range-picker"],
};

/** 纯函数式 API 组件：文档以「## 方法」为主，无属性表（P5 若补充属性文档可移除） */
const METHOD_ONLY = new Set(["message", "notification"]);

/** 属性表标题：任意 2–4 级标题行包含「属性」或「Props」（兼容 `## Checkbox 属性`、`### 属性` 等写法） */
const PROPS_HEADING = /^#{2,4}\s+.*(?:属性|Props)/m;

/** 围栏代码块起始（``` 或 ~~~） */
const FENCE_RE = /^(`{3,}|~{3,})/;
/** 顶层脚本块（顶层 = 不在围栏代码块内） */
const TOP_SCRIPT_SETUP_RE = /^<script\s+setup\s*>/;

/** 递归收集目录下的文件（跳过 node_modules 与点目录，如 .vitepress） */
function walkFiles(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

/** 统计一页中「顶层」`<script setup>` 的行号（围栏代码块内的不算） */
function topLevelScriptSetups(source) {
  const lines = source.split(/\r?\n/);
  const found = [];
  let fence = null;
  for (const [index, line] of lines.entries()) {
    const trimmed = line.trim();
    const fenceMatch = FENCE_RE.exec(trimmed);
    if (fenceMatch) {
      if (fence === null) fence = fenceMatch[1].charAt(0).repeat(3);
      else if (trimmed.startsWith(fence) && trimmed.slice(fence.length).trim() === "") fence = null;
      continue;
    }
    if (fence === null && TOP_SCRIPT_SETUP_RE.test(trimmed)) found.push(index + 1);
  }
  return found;
}

const kebabToPascal = (name) =>
  name
    .split("-")
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join("");

// 收集组件目录（第 2 层）
const components = [];
for (const category of readdirSync(COMP_ROOT, { withFileTypes: true })) {
  if (!category.isDirectory()) continue;
  const catDir = join(COMP_ROOT, category.name);
  for (const entry of readdirSync(catDir, { withFileTypes: true })) {
    if (entry.isDirectory()) components.push({ category: category.name, name: entry.name });
  }
}

// 读取文档页
const pages = new Map(); // pageName -> content
for (const f of readdirSync(DOCS_DIR)) {
  if (f.endsWith(".md"))
    pages.set(f.replace(/\.md$/, ""), readFileSync(join(DOCS_DIR, f), "utf-8"));
}
const pageNames = [...pages.keys()];

let failed = false;

for (const { name } of components) {
  const pascal = `Yd${kebabToPascal(name)}`;

  // 1. 覆盖率
  const hasPrimary = pageNames.includes(name);
  const hasSubPages = pageNames.some((p) => p.startsWith(`${name}-`));
  const mentioned = pageNames.some((p) => pages.get(p).includes(pascal));
  if (!hasPrimary && !hasSubPages && !mentioned) {
    console.error(`❌ [docs] src/components/**/${name} 无文档页（缺 docs/components/${name}.md）`);
    failed = true;
    continue;
  }

  // 2. 结构（仅检查主文档页；子页型组件按需自行维护）
  const primaryNames = PAGE_OVERRIDES[name] ?? [name];
  if (hasPrimary && !METHOD_ONLY.has(name)) {
    for (const pageName of primaryNames) {
      const content = pages.get(pageName);
      if (content !== undefined && !PROPS_HEADING.test(content)) {
        console.error(`❌ [docs] docs/components/${pageName}.md 缺少「## 属性 / Props」表格`);
        failed = true;
      }
    }
  }
}

// 3. 单脚本块：每页最多一个顶层 `<script setup>`
//    VitePress 把整页编译成一个 SFC，`@vitepress-code-preview/plugin` 只把 demo
//    虚拟模块注入「最后一个」顶层脚本块，多出来的会原样留在模板里 →
//    构建期报 `Single file component can contain only one <script setup> element`。
//    写在 `:::demo` 里的脚本块在 remark AST 中同样是顶层 html 节点，一样会被计入。
for (const file of walkFiles(join(ROOT, "docs"))) {
  if (!file.endsWith(".md")) continue;
  const lines = topLevelScriptSetups(readFileSync(file, "utf-8"));
  if (lines.length > 1) {
    const rel = relative(ROOT, file).split(sep).join("/");
    console.error(
      `❌ [docs] ${rel} 含 ${lines.length} 个顶层 <script setup>（第 ${lines.join("、")} 行）：一页只能有一个，否则构建期报 “Single file component can contain only one <script setup> element”`,
    );
    failed = true;
  }
}

console.log(`Docs guard: ${components.length} components, ${pageNames.length} pages`);
if (failed) {
  console.error(`\n❌ 文档覆盖或结构不完整。`);
  process.exit(1);
}
console.log("✅ Docs guard passed");
