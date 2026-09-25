/**
 * 图标名守卫 — CI 阻断脚本（K1）
 *
 * 背景：图标注册表（src/components/base/icon/registry.ts）历史上 kebab / camel
 * 混存（`chevron-left` 与 `chevronDown` 并存），`getIcon()` 对未知名字返回空串，
 * `<svg v-if="svgContent">` 不渲染、slot 也无内容 → 图标**静默消失**、按钮只剩
 * 可点区域、控制台零报错（R15 在 chat-page 发现 `pencil` 时确认的这一类缺陷）。
 *
 * 检查：扫 src 下全部 .vue / .ts 中传给图标的**字面量**名字——
 *   ① `<YdIcon ... name="lit">`   ② `:name="'lit'"`   ③ `getIcon('lit')`
 * 解析顺序与 getIcon 运行时一致：精确键 → kebab ↔ camel 归一化变体；
 * 两者都落空即阻断（说明该名字注册表里真没有，要么补图标要么改用已有的）。
 *
 * 非字面量（`:name="expr"` / 动态拼接）无法静态判定，不在覆盖范围——
 * 运行时兜底是 getIcon 的归一化 + 空串回退。
 */
import { readFileSync, readdirSync } from "fs";
import { join, relative, resolve, sep } from "path";

const ROOT = resolve(import.meta.dirname, "..");
const REGISTRY = join(ROOT, "src", "components", "base", "icon", "registry.ts");
const SCAN_DIR = join(ROOT, "src");

/** 从 registry.ts 提取全部顶层键（kebab 引号键 + camel 标识符键） */
function extractRegistryKeys() {
  const src = readFileSync(REGISTRY, "utf8");
  const keys = new Set();
  for (const m of src.matchAll(/(?:^|\n)\s*(?:"([a-z0-9-]+)"|([A-Za-z0-9]+)):\s*(?:'<|"<|`<)/g)) {
    keys.add(m[1] ?? m[2]);
  }
  return keys;
}

/** 与 registry.ts 的 getIcon 归一化逻辑保持同构（kebab ↔ camel） */
function alternateNameStyles(name) {
  if (!name) return [];
  const kebab = name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
  const camel = name.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
  return kebab === camel ? [] : [kebab, camel].filter((v) => v !== name);
}

function walkFiles(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else if (/\.(vue|ts)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const LITERAL_PATTERNS = [
  /<YdIcon\b[^>]*?\sname="([A-Za-z0-9-]+)"/g,
  /:name="['"]([A-Za-z0-9-]+)['"]"/g,
  /getIcon\(\s*['"]([A-Za-z0-9-]+)['"]\s*\)/g,
];

const registryKeys = extractRegistryKeys();
if (registryKeys.size < 100) {
  console.error(
    `❌ [icons] 注册表键解析异常（仅 ${registryKeys.size} 个，应 ≥100）——解析正则与 registry.ts 结构脱节，请先修脚本`,
  );
  process.exit(1);
}

const violations = [];
for (const file of walkFiles(SCAN_DIR)) {
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  lines.forEach((line, i) => {
    for (const pattern of LITERAL_PATTERNS) {
      for (const m of line.matchAll(pattern)) {
        const name = m[1];
        if (registryKeys.has(name)) continue;
        const alt = alternateNameStyles(name).find((v) => registryKeys.has(v));
        if (alt) continue; // 归一化可解析（getIcon 运行时兜得住）
        violations.push(
          `${relative(ROOT, file).split(sep).join("/")}:${i + 1}  "${name}"（注册表无此键，归一化也无解）`,
        );
      }
    }
  });
}

console.log(`Icons guard: ${registryKeys.size} registered, scanned ${SCAN_DIR}`);
if (violations.length) {
  console.error(`\n❌ ${violations.length} 处图标名不在注册表（图标会静默渲染为空）：`);
  for (const v of violations) console.error(`  ${v}`);
  console.error(
    `\n修复方式：改用注册表现有键，或在 registry.ts 补图标（feather 风格，stroke=currentColor）。`,
  );
  process.exit(1);
}
console.log("✅ Icons guard passed");
