#!/usr/bin/env node
/**
 * prop-value guard —— 字符串字面量 prop 的**取值**是否在声明 union 内
 *
 * 背景（第十二轮审计，2026-11-22）：`check-prop-drift` 只比对**名字**。
 * prop 名对而值错（`<YdButtonGroup size="sm">`，`ComponentSize` 里是
 * `small`）会通过全部现有门禁，然后在运行时生成一个不存在的 BEM 修饰类
 * （`yd-button-group--sm`，CSS 里只有 `--mini/--small/--large`）——
 * 样式静默失效，没有任何报错。`docs/components/button-group.md` 的示例
 * 正是这样：同页 API 表格写着正确值 `'mini' | 'small' | 'medium' | 'large'`，
 * 示例却用 `sm`/`md`/`lg`，自相矛盾且无人发现。
 *
 * 规则：从源码解析每个组件 prop 的字符串字面量 union（含引用全局类型别名），
 * 再扫描 docs / playground / src 的静态属性 `prop="value"`。`:` 绑定与含
 * `${}` / `{{ }}` 的值跳过（那是表达式，vue-tsc 负责）。
 *
 * 纯事实检查，无基线：越界即失败。
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");

function walk(dir, filter, out = []) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === "node_modules" || e.name === "dist") continue;
      // docs/.vitepress 是真实调用点来源，不能像其他守卫那样一律跳过点目录
      if (e.name.startsWith(".") && e.name !== ".vitepress") continue;
      if (e.name === "public" || e.name === "dist") continue;
      walk(p, filter, out);
    } else if (filter(e.name)) {
      out.push(p);
    }
  }
  return out;
}

/** `export type X = "a" | "b";`（纯字面量 union，允许跨行） */
function collectLiteralUnions(src) {
  const unions = new Map();
  for (const m of src.matchAll(/export\s+type\s+(\w+)\s*=\s*([\s\S]*?);/g)) {
    const body = m[2].replace(/\n/g, " ").trim();
    if (!/^(\|?\s*(?:"[^"]*"|'[^']*')\s*)+\|?$/.test(body)) continue;
    const lits = [...body.matchAll(/"([^"]*)"|'([^']*)'/g)].map((x) => x[1] ?? x[2]);
    if (lits.length >= 2) unions.set(m[1], new Set(lits));
  }
  return unions;
}

const globalUnions = new Map();
for (const f of walk(join(root, "src"), (n) => n.endsWith(".ts"))) {
  for (const [k, v] of collectLiteralUnions(readFileSync(f, "utf-8"))) globalUnions.set(k, v);
}

const componentPropUnions = new Map();
for (const f of walk(join(root, "src"), (n) => n.endsWith(".vue"))) {
  const src = readFileSync(f, "utf-8");
  const nameMatch = src.match(/defineOptions\(\{\s*name:\s*["'](\w+)["']/);
  if (!nameMatch) continue;
  const iface = src.match(/interface\s+Props\s*\{([\s\S]*?)\n\}/);
  if (!iface) continue;
  const propUnions = new Map();
  for (const m of iface[1].matchAll(/^ {2}(\w+)\??\s*:\s*([^;]+);/gm)) {
    const typeText = m[2].trim();
    const inline = [...typeText.matchAll(/"([^"]*)"|'([^']*)'/g)].map((x) => x[1] ?? x[2]);
    if (inline.length >= 2) {
      propUnions.set(m[1], new Set(inline));
      continue;
    }
    const ref = typeText.match(/^([A-Z]\w*)$/);
    if (ref && globalUnions.has(ref[1])) propUnions.set(m[1], globalUnions.get(ref[1]));
  }
  if (propUnions.size) componentPropUnions.set(nameMatch[1], propUnions);
}

const TARGETS = [
  ...walk(join(root, "docs"), (n) => n.endsWith(".md") || n.endsWith(".vue")),
  ...walk(join(root, "src"), (n) => n.endsWith(".vue")),
].filter((f) => !f.replace(/\\/g, "/").includes("/changelog-archive.md"));

const violations = [];
let checked = 0;
for (const f of TARGETS) {
  const src = readFileSync(f, "utf-8");
  for (const tag of src.matchAll(/<(Yd[A-Za-z]\w*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g)) {
    const comp = tag[1];
    const unions = componentPropUnions.get(comp);
    if (!unions) continue;
    for (const a of tag[2].matchAll(/(^|\s)([a-zA-Z][\w-]*)\s*=\s*"([^"]*)"/g)) {
      const prop = a[2];
      const value = a[3];
      const camel = prop.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      const allowed = unions.get(prop) ?? unions.get(camel);
      if (!allowed) continue;
      if (/[{}$]/.test(value)) continue; // 表达式或插值
      checked++;
      if (!allowed.has(value)) {
        violations.push({
          file: f.slice(root.length + 1).replace(/\\/g, "/"),
          where: `<${comp} ${prop}="${value}">`,
          allowed: [...allowed].join(" | "),
        });
      }
    }
  }
}

if (violations.length) {
  console.error(`❌ [prop-value] ${violations.length} 处静态属性取值不在声明 union 内：`);
  for (const v of violations) {
    console.error(`   ${v.file}: ${v.where} —— 合法值: ${v.allowed}`);
  }
  console.error(`\n   这类错误不会报错：Vue 会照常渲染并生成不存在的 BEM 修饰类，样式静默失效。`);
  process.exit(1);
}
console.log(
  `✅ Prop-value guard passed（${componentPropUnions.size} 个组件含字面量 union，${checked} 处静态属性取值全部合法）`,
);
