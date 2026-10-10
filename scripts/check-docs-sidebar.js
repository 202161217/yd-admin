/**
 * 文档侧边栏完整性守卫 — CI 阻断脚本
 *
 * 背景（2026-09-29 全量审计实证）：
 *   `docs/components/*.md` 可以「文件存在但侧边栏没登记」—— 页面能访问、
 *   `docs:build` 也会产出，但**导航里找不到入口**，等于对使用者不存在。
 *   实证 6 页处于该状态（affix / artifact / descriptions / input-tag / segmented / tour）。
 *   根因：侧边栏是 `docs/.vitepress/config.ts` 里的一张**手工维护的清单**，
 *   新增页面时漏加一行不会有任何告警。
 *
 * 检查内容：
 *   ① 每个 `docs/components/*.md` 都必须在侧边栏里有一条 `link` 指向它（孤儿页检测）。
 *   ② 反向：侧边栏里登记的 `/components/*` 链接必须**真实存在**对应文件（死链检测）。
 *      —— 少了这条，误删 md 文件时侧边栏会留下 404 入口。
 *
 * ⚠️ 双向都查是刻意的：只查 ① 会让「删了文件忘了删入口」永远潜伏；
 *    只查 ② 会让「加了文件忘了加入口」永远潜伏。
 */
import { readFileSync, readdirSync, existsSync } from "fs";
import { resolve, join } from "path";

const ROOT = resolve(import.meta.dirname, "..");
const DOCS = join(ROOT, "docs");
const COMP_DIR = join(DOCS, "components");
const CONFIG = join(DOCS, ".vitepress", "config.ts");

if (!existsSync(CONFIG)) {
  console.log("Docs sidebar guard: no vitepress config, skipped");
  process.exit(0);
}

const cfg = readFileSync(CONFIG, "utf8");

/** 侧边栏里登记的 `/components/xxx` 链接 */
const linked = new Set();
for (const m of cfg.matchAll(/link:\s*"([^"]+)"/g)) {
  if (m[1].startsWith("/components/")) linked.add(m[1].slice("/components/".length));
}

/** 磁盘上真实存在的组件文档页 */
const onDisk = readdirSync(COMP_DIR)
  .filter((f) => f.endsWith(".md") && f !== "index.md")
  .map((f) => f.slice(0, -".md".length));

let failed = false;

// ① 孤儿页：有文件、没入口
const orphans = onDisk.filter((name) => !linked.has(name));
for (const name of orphans) {
  console.error(
    `❌ [docs-sidebar] docs/components/${name}.md 存在但未登记侧边栏 —— ` +
      `页面能访问但导航里找不到入口。请在 docs/.vitepress/config.ts 的 ` +
      `sidebar["/components/"] 对应分组里加 { text: "...", link: "/components/${name}" }`,
  );
  failed = true;
}

// ② 死链：有入口、没文件
const dead = [...linked].filter((name) => !onDisk.includes(name));
for (const name of dead) {
  console.error(
    `❌ [docs-sidebar] 侧边栏登记了 /components/${name} 但 docs/components/${name}.md 不存在 —— 点击会 404`,
  );
  failed = true;
}

console.log(
  `Docs sidebar guard: ${onDisk.length} component pages, ${linked.size} sidebar links, ` +
    `${orphans.length} orphan(s), ${dead.length} dead link(s)`,
);

if (failed) {
  console.error("\n❌ 侧边栏与文档目录不一致。");
  process.exit(1);
}
console.log("✅ Docs sidebar guard passed");
