#!/usr/bin/env node
/**
 * 文档表格结构守卫 — CI 阻断脚本（无基线、纯事实检查）
 *
 * 背景（第十八轮审计实测，2026-11-23）：
 *   Markdown 表格里单元格的**联合类型**（`(string | number)[]`、
 *   `"add" | "remove"`）如果竖线不写成 `\|`，解析器会把一个单元格切成一列，
 *   整行错位 —— 渲染出来的表格会**丢掉列、并把后半段当成新列**。
 *   实测全库 4 处：`cascader.md` / `file-manager.md` / `tabs.md` /
 *   `token-counter.md`（最后一处是整行内容重复粘贴，更严重）。
 *
 * 为什么现有守卫发现不了：
 *   - `check-docs.js` 读表格是为了取**首列名字**（幻影 prop），列数错位不影响首列；
 *   - `check-prop-drift` / `check-prop-values` 同理只看特定列；
 *   - 没有任何守卫检查「这一行的单元格数是否与表头一致」。
 *   而 VitePress 渲染时不会报错 —— 表格只是静默地少显示内容。
 *
 * 判据（宁可漏报，不可误报）：
 *   - 只扫 `docs/**\/*.md` 的表格块；以首个表格行为表头基准；
 *   - 先遮蔽 `\|`（转义竖线），再按 `|` 切分计数；
 *   - 分隔行（`| --- | :--: |`）不比对；
 *   - 代码围栏内不扫描（``` 之间的内容不是表格）。
 *
 * 用法：
 *   node scripts/check-doc-tables.js            # 阻断检查
 *   node scripts/check-doc-tables.js --report   # 打印明细
 */
import { readFileSync, readdirSync } from "fs";
import { join, relative, resolve } from "path";

const ROOT = resolve(import.meta.dirname, "..");
const REPORT_ONLY = process.argv.includes("--report");

function walk(d, out = []) {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name.startsWith(".")) continue;
    const f = join(d, e.name);
    if (e.isDirectory()) walk(f, out);
    else if (e.name.endsWith(".md")) out.push(f);
  }
  return out;
}

/** 遮蔽转义竖线后计数（`\|` 不是列分隔符） */
const cellCount = (line) => line.replace(/\\\|/g, "\u0000").split("|").length;

/** 分隔行：| --- | :---: | ---: | */
const isSeparator = (t) => /^\|(?:\s*:?-{1,}:?\s*\|)+$/.test(t);

const FENCE = /^\s*(?:```|~~~)/;

const findings = [];
let tables = 0;
for (const f of walk(join(ROOT, "docs"))) {
  const rel = relative(ROOT, f).replace(/\\/g, "/");
  if (rel.startsWith("docs/analysis/")) continue;
  if (rel === "docs/changelog-archive.md") continue;

  const lines = readFileSync(f, "utf8").split("\n");
  let inFence = false;
  let headerCols = 0;
  let inTable = false;

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const t = raw.trim();

    if (FENCE.test(raw)) {
      inFence = !inFence;
      inTable = false;
      headerCols = 0;
      continue;
    }
    if (inFence) continue;

    if (!t.startsWith("|")) {
      inTable = false;
      headerCols = 0;
      continue;
    }
    const cols = cellCount(t);
    if (!inTable) {
      inTable = true;
      headerCols = cols;
      tables++;
      continue;
    }
    if (isSeparator(t)) continue;
    if (cols !== headerCols) {
      findings.push({
        file: rel,
        line: i + 1,
        cols,
        headerCols,
        text: t.length > 100 ? `${t.slice(0, 100)}…` : t,
      });
    }
  }
}

if (REPORT_ONLY) {
  console.log(`扫描 ${tables} 张表，异常行 ${findings.length} 处：`);
  for (const x of findings) {
    console.log(`  ${x.file}:${x.line}  单元格 ${x.cols} / 表头 ${x.headerCols}`);
    console.log(`     ${x.text}`);
  }
  process.exit(0);
}

if (findings.length) {
  console.error(
    `\n❌ [doc-tables] ${findings.length} 行表格的单元格数与表头不一致` +
      `（多半是联合类型里的 \`|\` 没写成 \`\\|\`，或整行内容被重复粘贴）：\n`,
  );
  for (const x of findings) {
    console.error(`   • ${x.file}:${x.line}  ${x.cols} / ${x.headerCols}`);
    console.error(`     ${x.text}`);
  }
  console.error(
    `\n→ 单元格内的竖线必须转义为 \`\\|\`（如 \`'auto' \\| 'classic'\`）；` +
      `若确实是多余内容则删掉。行号是**表格行**在文件中的位置。`,
  );
  process.exit(1);
}

console.log(`✅ Doc-tables guard passed（${tables} 张表，0 处列数错位）`);
