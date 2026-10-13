/**
 * 守卫：`docs/analysis/**` 里对**本仓源码**的引用必须解析到真实符号。
 *
 * 背景（2026-10-13 实证）：`vxe-table-4.22.3-feature-matrix.md` 里 38 处
 * `` `file.ext:L-L` `` 行号引用中，至少 5 处是**凭印象写的假引用**
 * （`body.ts:313-328` —— vxe 里查无 pre-empty；`table.ts:4421` 实际是行分组展开事件；
 * `table.ts:2040-2139` 实际是 `calcCellHeight`；`table.ts:505-523` 实际位置是 423；
 * `table.ts:1516` 实际是 1392），另有十余处被后续改动**顶歪**。
 *
 * 分析文档的引用错了比没有引用更糟 —— 它会被当成「已实证的结论」传递下去，
 * 于是下一轮照着做不存在的能力（本仓最忌讳的「文档承诺 vs 实现」缺陷的制度版）。
 *
 * 规则（两条，都是硬规则）：
 *   ① **禁止行号引用** `` `xxx.ts:123` `` —— 行号随每次改动漂移，天生不可守；
 *      一律写成**符号引用**：`` (`use-table-sort.ts` 的 `customSortMethods`) ``。
 *   ② 每个符号引用必须解析：文件存在（按 basename 在 `src/` `tests/` `docs/`
 *      `apps/demo/src/` 里找）**且**该符号（或测试标题）在文件文本里真实出现。
 *
 * vxe 侧引用（`` vxe `table.js` 的 `symbol` ``）需要联网取源码，本守卫**跳过**，
 * 由一次性探针 `scripts/_probe-matrix-citations.mjs` 负责（unpkg）。
 *
 * 用法：`node scripts/check-matrix-citations.js [--check]`（`--check` 为默认，仅为与
 * 其它守卫的调用形状一致）。
 */
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const DOCS = [join(ROOT, "docs", "analysis", "vxe-table-4.22.3-feature-matrix.md")];

/** 标记：引用的是**已删除/已移除**的符号时，紧跟其后的注记（否则历史记录会被误报） */
const HISTORICAL = /删除|移除|历史|曾/;

/**
 * 按 basename 或仓库相对路径找文件（返回相对路径）；找不到返回 null。
 * 引用可能写成 `tests/x.test.ts`（带目录）或 `use-table-tree.ts`（纯 basename）。
 */
async function locateInRepo(fileRef) {
  const { readdir } = await import("node:fs/promises");
  const norm = fileRef.replace(/\\/g, "/");
  if (existsSync(join(ROOT, norm))) return norm;
  const baseName = norm.split("/").pop();
  const walk = async (rel) => {
    const abs = join(ROOT, rel);
    if (!existsSync(abs)) return null;
    for (const entry of await readdir(abs, { withFileTypes: true })) {
      const childRel = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (entry.name === "node_modules") continue;
        const hit = await walk(childRel);
        if (hit) return hit;
      } else if (entry.name === baseName) {
        return childRel;
      }
    }
    return null;
  };
  for (const dir of ["src", "tests", "docs/components", "apps/demo/src"]) {
    const hit = await walk(dir);
    if (hit) return hit;
  }
  return null;
}

async function main() {
  const violations = [];
  let localChecked = 0;
  let vxeSkipped = 0;

  for (const docPath of DOCS) {
    if (!existsSync(docPath)) {
      violations.push(`文档不存在：${docPath}`);
      continue;
    }
    const md = await readFile(docPath, "utf8");
    const rel = docPath.slice(ROOT.length + 1);

    // 规则 ①：禁止行号引用
    const lineCite = /`[\w./-]+\.(?:ts|js|vue|md):\d+(?:-\d+)?`/g;
    for (const m of md.matchAll(lineCite)) {
      const line = md.slice(0, m.index).split("\n").length;
      violations.push(
        `${rel}:${line} 行号引用 ${m[0]} —— 请改为符号引用（如 \`file.ts\` 的 \`symbol\`）`,
      );
    }

    // 规则 ②：符号引用必须解析。形状：`file.ext` 的 `symbol`（可带 vxe 前缀）
    const symCite = /(vxe\s+)?`([\w./-]+\.(?:ts|js|vue|md))`\s*的\s*(?:\*\*)?`([^`]+)`/g;
    for (const m of md.matchAll(symCite)) {
      const isVxe = Boolean(m[1]);
      const file = m[2];
      const rawSymbol = m[3];
      const line = md.slice(0, m.index).split("\n").length;
      if (isVxe) {
        vxeSkipped++;
        continue;
      }
      // 历史引用（已删除/已移除的符号）—— 必须显式标注，否则历史记录会被误报。
      // 判定 = citation 之后**同一行**内出现标记（覆盖 `…，已删除）` 这类形状）。
      const after = md
        .slice(m.index + m[0].length)
        .split("\n")[0]
        .slice(0, 40);
      if (HISTORICAL.test(after)) continue;
      // `symbol()` 的调用括号不参与匹配
      const symbol = rawSymbol.replace(/\(\s*\)\s*$/, "");
      // 测试标题引用：`tests/x.test.ts` 的 **`"标题"`** → 按标题文本查文件
      const relPath = await locateInRepo(file);
      if (relPath === null) {
        violations.push(`${rel}:${line} 引用找不到文件：${file}`);
        continue;
      }
      const text = await readFile(join(ROOT, relPath), "utf8");
      const title = symbol.replace(/^["']|["']$/g, "");
      const hit =
        title.startsWith('"') || title.startsWith("'")
          ? text.includes(title)
          : new RegExp(`\\b${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(text);
      if (!hit) {
        violations.push(`${rel}:${line} 符号 ${title} 在 ${relPath} 里查不到`);
        continue;
      }
      localChecked++;
    }
  }

  if (violations.length > 0) {
    console.error(`\n❌ [matrix-citations] ${violations.length} 处引用无法解析：\n`);
    for (const v of violations) console.error(`  - ${v}`);
    console.error(
      `\n→ 行号引用一律禁止（会漂移）；符号引用的符号必须在该文件里真实存在。` +
        `\n→ vxe 侧引用需联网核验，跑 \`node scripts/_probe-matrix-citations.mjs\`。\n`,
    );
    process.exit(1);
  }
  console.log(
    `✅ Matrix-citations guard passed（本仓符号引用 ${localChecked} 处全部解析；跳过 vxe 侧 ${vxeSkipped} 处）`,
  );
}

main().catch((err) => {
  console.error("守卫执行失败：", err);
  process.exit(2);
});
