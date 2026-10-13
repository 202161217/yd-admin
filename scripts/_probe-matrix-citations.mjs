/**
 * 一次性探针：核验矩阵里 **vxe 侧**的符号引用（`pnpm guard` 的
 * `check-matrix-citations.js` 跳过这部分 —— 它需要联网取 vxe 源码）。
 *
 * 判据（不做归属启发式，改用「双边存在性」，更简单也更强）：
 *   该行每个形似标识符的反引号 token，必须在 **vxe 源文件**或**本仓任一源文件**里出现。
 *   两边都查不到 → 这就是一条假引用（2026-10-13 因此查出 5 处）。
 *
 * ⚠️ 形似标识符 = `/^[A-Za-z_$][\w$.]*$/`；像 `Map<string, SortMethod>` 这种**我方改法代码**
 * 不是引用，不查。
 */
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";

const ROOT = resolve(import.meta.dirname, "..");
const MATRIX = join(ROOT, "docs", "analysis", "vxe-table-4.22.3-feature-matrix.md");
const CACHE = join(tmpdir(), "vxe-probe-src");
const VXE_BASE = "https://unpkg.com/vxe-table@4.22.3/es/table/src";

async function readVxe(name) {
  const local = join(CACHE, name);
  if (!existsSync(local)) {
    const res = await fetch(`${VXE_BASE}/${name}`);
    if (!res.ok) throw new Error(`取 vxe 源失败 ${res.status}`);
    await mkdir(CACHE, { recursive: true });
    await writeFile(local, await res.text(), "utf8");
  }
  return readFile(local, "utf8");
}

/** 本仓全部源文件拼成一份索引（token 存在性判定用） */
async function loadRepoIndex() {
  const { readdir } = await import("node:fs/promises");
  const out = [];
  const walk = async (rel) => {
    const abs = join(ROOT, rel);
    if (!existsSync(abs)) return;
    for (const e of await readdir(abs, { withFileTypes: true })) {
      if (e.name === "node_modules" || e.name === ".git" || e.name === "dist") continue;
      const child = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) await walk(child);
      else if (/\.(ts|vue|js|mjs)$/.test(e.name))
        out.push(await readFile(join(ROOT, child), "utf8"));
    }
  };
  for (const dir of ["src", "tests", "docs/components", "apps/demo/src", "scripts"])
    await walk(dir);
  return out.join("\n");
}

async function main() {
  const md = await readFile(MATRIX, "utf8");
  const lines = md.split("\n");
  const sources = new Map();
  const repoIndex = await loadRepoIndex();
  const problems = [];
  const ok = [];
  let inVxe = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fileMatch = line.match(/vxe\s+`([a-z]+\.js)`/);
    if (!fileMatch) continue;
    const file = fileMatch[1];
    if (!sources.has(file)) sources.set(file, await readVxe(file));
    const src = sources.get(file);

    for (const t of line.matchAll(/`([^`]+)`/g)) {
      const token = t[1];
      if (!/^[A-Za-z_$][\w$.]*$/.test(token) || token.includes(".js")) continue;
      if (src.includes(token)) {
        ok.push(`L${i + 1} ${token}（vxe ${file}）`);
        inVxe++;
      } else if (repoIndex.includes(token)) {
        ok.push(`L${i + 1} ${token}（本仓）`);
      } else {
        problems.push(`L${i + 1} \`${token}\` 在 vxe \`${file}\` 与本仓源里都查不到`);
      }
    }
  }

  console.log(`\n=== vxe 侧引用核验（源文件：${[...sources.keys()].join(", ")}）===\n`);
  for (const t of ok) console.log(`  ✔ ${t}`);
  if (problems.length > 0) {
    console.error(`\n❌ ${problems.length} 个 token 两边都查不到：`);
    for (const p of problems) console.error(`  - ${p}`);
    process.exit(1);
  }
  console.log(`\n✅ 全部解析（其中 ${inVxe} 个确认存在于 vxe 源，其余为本仓符号）。\n`);
}

main().catch((err) => {
  console.error("核验失败：", err);
  process.exit(2);
});
