/**
 * 文档锚点守卫 — CI 阻断脚本
 *
 * 背景（2026-11-23 第二十轮审计实证）：
 *   VitePress 的 dead-link 检查**会剥掉 fragment 再比对文件**
 *   （`url.replace(/[?#].*$/, "")`，见 vitepress/dist/node 的 linkPlugin 内联实现），
 *   所以 `[x](./foo#深度筛选-filterdeep)` 只要 `foo.md` 存在就永远通过 ——
 *   **锚点写错一个连字符也没人拦**。实测存量 2 处断裂：
 *     - table.md `#深度筛选filterdeep`（缺连字符，真 id 是 `深度筛选-filterdeep`）
 *     - table.md `#宽度约束-minwidth--maxwidth`（多连字符，真 id 是 `宽度约束-minwidth-maxwidth`）
 *   两处点击都只是「跳不过去」，页面本身正常，`docs:build` 全绿，人工极难发现。
 *
 * 为什么用 VitePress 自己的渲染器而不是手写 slugify：
 *   本库标题大量含中文、全角括号、行内代码与 HTML 标签。手写近似在
 *   `宽度约束（minWidth / maxWidth）` 上就会出错 —— 全角 `（）` 经 NFKD 分解成
 *   ASCII 括号后才被 `rSpecial` 替换，纯手写很难复现这些边界。
 *   渲染 199 页实测约 1.1s（`highlight: () => ""` 关掉代码高亮后），
 *   放进 `pnpm guard` 预算可接受。**唯一可信源 = 实际生成的 HTML id。**
 *
 * 检查口径：
 *   - 只查 markdown 内联链接 `[t](path#frag)`；本仓无引用式定义与 `<a href>` 写法
 *     （2026-11-23 全量扫描确认 0 处），出现时需扩写。
 *   - 围栏代码块内的示例链接不查（那是文档内容，不是站点导航）。
 *   - 目标文件不存在时**跳过**（由文档站构建期的 dead-link 检查负责，两者不重复）。
 *   - 纯 `#frag` 同页锚点按当前文件解析。
 *   - 外链（http/https/mailto）不查。
 */
import { readFileSync, readdirSync, existsSync, statSync } from "fs";
import { join, resolve, dirname, relative, sep } from "path";

const ROOT = resolve(import.meta.dirname, "..");
const DOCS = join(ROOT, "docs");

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const mdFiles = walk(DOCS).filter((f) => f.endsWith(".md"));
if (!mdFiles.length) {
  console.log("Doc anchors guard: no markdown pages, skipped");
  process.exit(0);
}

// 关掉代码高亮：本守卫只关心 heading id，shiki 初始化会让 199 页渲染慢一个数量级。
const { createMarkdownRenderer } = await import("vitepress");
const md = await createMarkdownRenderer(DOCS, { highlight: () => "" }, "/");

const idCache = new Map();
function idsOf(file) {
  if (idCache.has(file)) return idCache.get(file);
  const info = { ids: new Set(), error: null };
  try {
    const html = md.render(readFileSync(file, "utf-8"));
    for (const m of html.matchAll(/\sid="([^"]*)"/g)) info.ids.add(m[1]);
  } catch (error) {
    info.error = error.message;
  }
  idCache.set(file, info);
  return info;
}

/** 解析相对/绝对路径到磁盘文件，兼容 VitePress clean URL（无扩展名 → .md / index.md） */
function resolveTarget(fromFile, pathPart) {
  const base = pathPart.startsWith("/")
    ? join(DOCS, pathPart.replace(/^\//, ""))
    : resolve(dirname(fromFile), pathPart);
  return [base, `${base}.md`, join(base, "index.md")].find(
    (p) => existsSync(p) && statSync(p).isFile(),
  );
}

const EXTERNAL_RE = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i;
const LINK_RE = /\[([^\]]*)\]\(([^)\s]+)\)/g;

const broken = [];
const renderErrors = [];
let checked = 0;

for (const file of mdFiles) {
  const lines = readFileSync(file, "utf-8").split(/\r?\n/);
  let fence = null;
  for (const [index, line] of lines.entries()) {
    const trimmed = line.trim();
    const fenceMatch = /^(`{3,}|~{3,})/.exec(trimmed);
    if (fenceMatch) {
      const marker = fenceMatch[1][0].repeat(3);
      if (fence === null) fence = marker;
      else if (trimmed.startsWith(fence) && trimmed.slice(fence.length).trim() === "") fence = null;
      continue;
    }
    if (fence !== null) continue;

    for (const m of line.matchAll(LINK_RE)) {
      const target = m[2];
      if (EXTERNAL_RE.test(target)) continue;
      const hashIndex = target.indexOf("#");
      if (hashIndex === -1) continue;
      const fragment = target.slice(hashIndex + 1);
      if (!fragment) continue;

      const pathPart = target.slice(0, hashIndex);
      const resolved = pathPart === "" ? file : resolveTarget(file, pathPart);
      if (!resolved) continue; // 文件缺失 → 构建期 dead-link 负责

      checked++;
      const { ids, error } = idsOf(resolved);
      if (error) {
        renderErrors.push({
          from: `${relative(ROOT, file).split(sep).join("/")}:${index + 1}`,
          target: relative(ROOT, resolved).split(sep).join("/"),
          error,
        });
        continue;
      }
      if (!ids.has(fragment)) {
        broken.push({
          from: `${relative(ROOT, file).split(sep).join("/")}:${index + 1}`,
          target,
          ids: [...ids].filter(Boolean),
        });
      }
    }
  }
}

if (renderErrors.length) {
  console.error(`\n❌ [doc-anchors] ${renderErrors.length} 个文档页渲染失败，无法校验锚点：`);
  for (const r of renderErrors) console.error(`   • ${r.from} → ${r.target}\n     ${r.error}`);
}

if (broken.length) {
  console.error(
    `\n❌ [doc-anchors] ${broken.length} 条锚点指向不存在的标题 id` +
      `（VitePress 的 dead-link 检查会剥掉 #fragment，永远发现不了这类断裂）：`,
  );
  for (const b of broken) {
    console.error(`   • ${b.from} → ${b.target}`);
    const near = b.ids.filter((id) => /[\u4e00-\u9fa5]/.test(id)).slice(0, 8);
    if (near.length) console.error(`     目标页可用锚点（中文，前 8 个）：${near.join(" · ")}`);
  }
  console.error(
    `→ 运行 \`node scripts/check-doc-anchors.mjs --list <页面路径>\` 可列出该页全部真实 id。`,
  );
}

if (process.argv.includes("--list")) {
  const target = process.argv[process.argv.indexOf("--list") + 1];
  if (target) {
    const abs = existsSync(target) ? target : join(ROOT, target);
    if (existsSync(abs)) {
      console.log(`\n${relative(ROOT, abs).split(sep).join("/")} 的真实 heading id：`);
      console.log([...idsOf(abs).ids].filter(Boolean).join("\n"));
    } else {
      console.error(`找不到文件：${target}`);
    }
  }
  process.exit(0);
}

console.log(
  `Doc anchors guard: ${mdFiles.length} pages, ${checked} anchor link(s), ` +
    `${broken.length} broken, ${renderErrors.length} render error(s)`,
);

if (broken.length || renderErrors.length) {
  console.error("\n❌ 文档锚点无法解析。");
  process.exit(1);
}
console.log("✅ Doc anchors guard passed");
