/**
 * 组件发现共享库 —— check-registration.js（守卫）与 build-styles.mjs（CSS 产物生成器）
 * 必须看到同一个「组件宇宙」，否则守卫放行的心智模型和产物生成的心智模型会分叉。
 *
 * 从 check-registration.js 原样迁入的部分（resolveModule / resolveSpec /
 * findDeclaringFile / collectReachableVue / collectExportedNames）不要再在别处
 * 复制粘贴 —— 需要组件发现能力时 import 这里。
 */
import { existsSync, readFileSync, readdirSync, statSync } from "fs";
import { dirname, join, resolve } from "path";

export const ROOT = resolve(import.meta.dirname, "..", "..");
export const COMP_ROOT = join(ROOT, "src", "components");

export const isComponentName = (n) => /^Yd[A-Z][A-Za-z0-9]*$/.test(n);

/** 解析模块说明符到真实文件（.ts / .vue / .js / <dir>/index.ts） */
export function resolveModule(fromFile, spec) {
  const base = resolve(dirname(fromFile), spec);
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.vue`,
    `${base}.js`,
    join(base, "index.ts"),
    join(base, "index.js"),
  ];
  for (const c of candidates) if (existsSync(c) && statSync(c).isFile()) return c;
  return null;
}

/**
 * 解析模块说明符到真实文件。
 *
 * ⚠️ 必须处理 **TS 的 ESM 风格 `.js` 说明符**：本项目在源码里写
 * `export ... from "./filter-criteria/index.js"`，但磁盘上是 `index.ts`
 * （`verbatimModuleSyntax` 下的标准写法）。若只按原样拼接扩展名，
 * `./x/index.js` 会拼成 `x/index.js.ts` 而永远解析失败
 * —— 表现为「明明导出了却被判未导出」的**假阳性**（守卫曾实测踩到）。
 */
export function resolveSpec(fromFile, spec) {
  const base = resolve(dirname(fromFile), spec);
  // 去掉末尾 `.js`/`.mjs` 再试 TS 变体（保留原样也一并尝试，兼容真实 .js 产物）
  const stripped = base.replace(/\.(mjs|js)$/, "");
  const candidates = [base, `${base}.ts`, `${base}.vue`, `${base}.js`, join(base, "index.ts")];
  if (stripped !== base) {
    candidates.push(
      `${stripped}.ts`,
      `${stripped}.tsx`,
      `${stripped}.vue`,
      stripped,
      join(stripped, "index.ts"),
    );
  }
  for (const c of candidates) {
    if (existsSync(c) && statSync(c).isFile()) return c;
  }
  return null;
}

/**
 * 从 barrel 出发，找到「声明」目标导出名的那份源文件。
 * 会穿透 `export { X } from "..."` 与 `export * from "..."`。
 */
export function findDeclaringFile(file, name, seen = new Set()) {
  if (!file || seen.has(file)) return null;
  seen.add(file);
  if (file.endsWith(".vue")) return file;
  const src = readFileSync(file, "utf-8");

  // export { default as YdX, YdY } from "./rel"
  for (const m of src.matchAll(/export\s*\{([^}]+)\}\s*from\s*["']([^"']+)["']/g)) {
    for (const spec of m[1].split(",")) {
      const parts = spec
        .trim()
        .split(/\s+as\s+/)
        .map((s) => s.trim());
      const exported = parts[1] ?? parts[0];
      if (exported !== name) continue;
      const target = resolveModule(file, m[2]);
      return findDeclaringFile(target, name, seen) ?? target;
    }
  }

  // export * from "./rel"
  for (const m of src.matchAll(/export\s*\*\s*from\s*["']([^"']+)["']/g)) {
    const hit = findDeclaringFile(resolveModule(file, m[1]), name, seen);
    if (hit) return hit;
  }

  // 就地声明（tree-node.ts 这类 defineComponent）
  return file;
}

/** 从任意入口出发，收集所有可达的 `.vue` 文件（穿透 re-export / export *） */
export function collectReachableVue(entry, seen = new Set(), out = new Set()) {
  if (!entry || seen.has(entry)) return out;
  seen.add(entry);
  if (entry.endsWith(".vue")) {
    out.add(entry.replace(/\\/g, "/"));
    return out;
  }
  let src;
  try {
    src = readFileSync(entry, "utf-8");
  } catch {
    return out;
  }
  for (const m of src.matchAll(/export\s*\{[^}]*\}\s*from\s*["']([^"']+)["']/g)) {
    collectReachableVue(resolveSpec(entry, m[1]), seen, out);
  }
  for (const m of src.matchAll(/export\s*\*\s*from\s*["']([^"']+)["']/g)) {
    collectReachableVue(resolveSpec(entry, m[1]), seen, out);
  }
  return out;
}

/** 类别 barrel 导出的全部 `Yd*` 组件名（穿透 `export *` 子 barrel） */
export function collectExportedNames() {
  const exportedNames = new Set();
  for (const cat of readdirSync(COMP_ROOT, { withFileTypes: true })) {
    if (!cat.isDirectory()) continue;
    const barrel = join(COMP_ROOT, cat.name, "index.ts");
    if (!existsSync(barrel)) continue;
    const src = readFileSync(barrel, "utf-8");

    for (const m of src.matchAll(/export\s*\{\s*default\s+as\s+(Yd[A-Za-z0-9_]+)/g)) {
      exportedNames.add(m[1]);
    }
    for (const m of src.matchAll(/export\s*\{([^}]+)\}/g)) {
      for (const spec of m[1].split(",")) {
        const parts = spec
          .trim()
          .split(/\s+as\s+/)
          .map((s) => s.trim());
        const n = parts[1] ?? parts[0];
        if (n && isComponentName(n)) exportedNames.add(n);
      }
    }
    // export * from "./x" —— 穿透子 barrel（flow-chart / knowledge-graph）
    for (const m of src.matchAll(/export\s*\*\s*from\s*["']([^"']+)["']/g)) {
      const target = resolveModule(barrel, m[1]);
      if (!target) continue;
      const sub = readFileSync(target, "utf-8");
      for (const n of sub.matchAll(/export\s*\{\s*default\s+as\s+(Yd[A-Za-z0-9_]+)/g)) {
        exportedNames.add(n[1]);
      }
    }
  }
  return exportedNames;
}

/**
 * 组件宇宙：src/components 下**所有**声明了 `name: "YdXxx"` 的文件（公开 + 内部件）。
 * CSS 依赖闭包需要内部件（如 menu 渲染的 YdMenuItemContent 也有自己的样式），
 * 只看 barrel 导出集会漏掉它们。
 *
 * 返回 Map<name, file>；同名多文件取首个 .vue（理论上不应发生，发生即告警）。
 */
export function discoverAllNamedComponents() {
  const byName = new Map();
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) {
        walk(p);
        continue;
      }
      if (!/\.(vue|ts)$/.test(e.name) || e.name.endsWith(".d.ts")) continue;
      let src;
      try {
        src = readFileSync(p, "utf-8");
      } catch {
        continue;
      }
      for (const m of src.matchAll(/name\s*:\s*["'](Yd[A-Z][A-Za-z0-9_]*)["']/g)) {
        const name = m[1];
        const prev = byName.get(name);
        if (!prev || (prev.endsWith(".ts") && p.endsWith(".vue"))) byName.set(name, p);
      }
    }
  };
  walk(COMP_ROOT);
  return byName;
}
