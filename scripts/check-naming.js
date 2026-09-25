/**
 * 命名守卫 — CI 阻断脚本
 *
 * 依据 CODING_STANDARDS.md §9（组件命名规范）对 src/components 做静态检查，
 * 防止存量整改后命名再次漂移（naming-normalization-plan.md 的根因结论）。
 *
 * 检查项：
 *   1. alias-prop           §9.3 禁用别名 prop（border/state/orientation/dir/allowClear/spinning）
 *   2. enable-prefix-prop   §9.3 布尔属性裸形容词优先，新增 enable* 前缀需进基线
 *   3. event-naming         §9.4 事件 kebab-case 或 update:*，禁 camelCase / on 前缀
 *   4. expose-noun          §9.5 defineExpose 禁纯数据名词
 *   5. slot-passthrough     §9.9 禁 $slots 隐式全量透传
 *   6. hardcoded-transition §2.1 过渡时长须用 --yd-* token
 *   7. dark-theme-override  §2.3 组件内 [data-theme="dark"] 须在白名单（应迁移 token 层）
 *   8. template-cjk         §8 模板内用户可见文案不得硬编码 CJK（应走 i18n）
 *   9. literal-i18n-attr    §8 模板内用户可见属性不得硬编码**字面量**文案（英文同样要 i18n）
 *
 * 基线机制：存量违记录入 scripts/naming-baseline.json；基线外新增违规则阻断 CI。
 * 随 §9.8 整改推进，用 --update-baseline 收缩基线（只允许变小）。
 */
import { readFileSync, writeFileSync, existsSync } from "fs";
import { readdirSync, statSync } from "fs";
import { resolve, relative, join } from "path";

const ROOT = resolve(import.meta.dirname, "..");
const SRC = join(ROOT, "src", "components");
const BASELINE_FILE = join(ROOT, "scripts", "naming-baseline.json");

// ---------- 违规白名单（带理由，评审时可查） ----------
/** 允许在组件 <style> 内写 [data-theme="dark"] 覆盖的文件（E3 清单，迁移 token 后移除） */
const DARK_THEME_WHITELIST = new Map([
  ["src/components/base/login/login.vue", "品牌登录页背景深色特例（E3 待迁移 token）"],
  ["src/components/base/tree-select/tree-select.vue", "树选择暗色覆盖（E3 待迁移 token）"],
]);

/** §9.3 禁用的别名 prop 名 → 标准名 */
const ALIAS_PROPS = {
  border: "bordered",
  state: "status",
  orientation: "direction",
  dir: "direction",
  allowClear: "clearable",
  spinning: "loading",
};

/** §9.5 禁止出现在 defineExpose 的纯数据名词 */
const EXPOSE_NOUNS = new Set([
  "value",
  "size",
  "color",
  "label",
  "text",
  "title",
  "name",
  "id",
  "data",
  "options",
  "items",
  "count",
]);

// ---------- 工具 ----------
function walkVueFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) out.push(...walkVueFiles(full));
    else if (entry.endsWith(".vue")) out.push(full);
  }
  return out;
}

/** 从 startIdx 的 `{` 起做括号配平，返回闭合位置（不含） */
function matchBrace(text, startIdx) {
  let depth = 0;
  for (let i = startIdx; i < text.length; i++) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/** 提取 <script setup> / <script> 内容 */
function extractScript(source) {
  const m = source.match(/<script[^>]*>([\s\S]*?)<\/script>/);
  return m ? m[1] : "";
}

/** 提取首个顶层 <template> 到最后一个 </template> 的内容，并去掉 HTML 注释 */
function extractTemplate(source) {
  const start = source.indexOf("<template");
  const end = source.lastIndexOf("</template>");
  if (start === -1 || end === -1) return "";
  let tpl = source.slice(start, end);
  tpl = tpl.replace(/<!--[\s\S]*?-->/g, "");
  return tpl;
}

/** 提取所有 <style> 块内容 */
function extractStyles(source) {
  const out = [];
  const re = /<style[^>]*>([\s\S]*?)<\/style>/g;
  let m;
  while ((m = re.exec(source)) !== null) out.push(m[1]);
  return out.join("\n");
}

/** 收集 script 中所有 *Props* 形态的 prop 定义区块（interface XProps {…} / defineProps<{…}>） */
function extractPropRegions(script) {
  const regions = [];
  // interface XxxProps { ... }（含 interface Props）
  const ifaceRe = /interface\s+\w*Props\w*\s*\{/g;
  let m;
  while ((m = ifaceRe.exec(script)) !== null) {
    const end = matchBrace(script, m.index + m[0].length - 1);
    if (end > 0) regions.push(script.slice(m.index + m[0].length, end));
  }
  // defineProps<{ ... }> 内联对象
  const dp = script.indexOf("defineProps<{");
  if (dp !== -1) {
    const open = script.indexOf("{", dp + "defineProps<".length);
    const end = matchBrace(script, open);
    if (end > 0) regions.push(script.slice(open + 1, end));
  }
  return regions;
}

/** 区块内的字段名（行首标识符）；紧邻 JSDoc 标注 @deprecated 的旧名别名豁免 */
function fieldNames(region) {
  const names = new Set();
  const lines = region.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^\s*(?:readonly\s+)?["']?([A-Za-z_$][\w$]*)["']?\??\s*:/);
    if (!m) continue;
    // 回看最多 4 行注释，@deprecated 标注的别名为合法存量（§9.8 迁移策略）
    let deprecated = false;
    for (let j = i - 1; j >= Math.max(0, i - 4); j--) {
      const line = lines[j].trim();
      if (line === "") continue;
      if (line.includes("@deprecated")) {
        deprecated = true;
        break;
      }
      if (/^(\/\*|\*)/.test(line)) continue; // 注释行，继续回看
      break; // 非注释行，停止回看
    }
    if (!deprecated) names.add(m[1]);
  }
  return names;
}

/** 提取事件名：元组式 `name: [...]`、调用签名式 `(e: "name"...)`、数组式 defineEmits(["a"]) */
function extractEventNames(script) {
  const names = new Set();
  const de = script.indexOf("defineEmits<{");
  if (de !== -1) {
    const open = script.indexOf("{", de + "defineEmits<".length);
    const end = matchBrace(script, open);
    if (end > 0) {
      const body = script.slice(open + 1, end);
      for (const line of body.split("\n")) {
        const m = line.match(/^\s*["']?([A-Za-z][\w:]*)["']?\s*:\s*\[/);
        if (m) names.add(m[1]);
      }
    }
  }
  for (const m of script.matchAll(/\(\s*(?:e|evt|event)\s*:\s*"([^"]+)"/g)) names.add(m[1]);
  const arr = script.match(/defineEmits\(\[([^\]]*)\]/);
  if (arr) {
    for (const m of arr[1].matchAll(/["']([^"']+)["']/g)) names.add(m[1]);
  }
  return names;
}

/** 提取 defineExpose({...}) 的顶层键 */
function extractExposeKeys(script) {
  const keys = new Set();
  let idx = script.indexOf("defineExpose(");
  while (idx !== -1) {
    const open = script.indexOf("{", idx);
    if (open === -1) break;
    const end = matchBrace(script, open);
    if (end > 0) {
      const body = script.slice(open + 1, end);
      for (const line of body.split("\n")) {
        const m = line.match(/^\s*(?:async\s+)?([A-Za-z_$][\w$]*)\s*[,:]/);
        if (m) keys.add(m[1]);
      }
    }
    idx = script.indexOf("defineExpose(", idx + 1);
  }
  return keys;
}

const isValidEventName = (name) =>
  /^update:[A-Za-z][\w]*$/.test(name) || /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(name);

// ---------- 主流程 ----------
const violations = new Set();

for (const file of walkVueFiles(SRC)) {
  const rel = relative(ROOT, file).replaceAll("\\", "/");
  const source = readFileSync(file, "utf-8");
  const script = extractScript(source);
  const template = extractTemplate(source);
  const styles = extractStyles(source);

  const push = (rule, detail) => violations.add(`${rel}::${rule}::${detail}`);

  // 1 & 2. prop 命名
  for (const region of extractPropRegions(script)) {
    for (const name of fieldNames(region)) {
      if (Object.hasOwn(ALIAS_PROPS, name)) push("alias-prop", `${name} → ${ALIAS_PROPS[name]}`);
      if (/^enable[A-Z]/.test(name)) push("enable-prefix-prop", name);
    }
  }

  // 3. 事件命名
  for (const name of extractEventNames(script)) {
    if (!isValidEventName(name)) push("event-naming", name);
  }

  // 4. expose 纯数据名词
  for (const key of extractExposeKeys(script)) {
    if (EXPOSE_NOUNS.has(key)) push("expose-noun", key);
  }

  // 5. $slots 隐式全量透传
  for (const line of template.split("\n")) {
    if (line.includes("v-for") && line.includes("$slots"))
      push("slot-passthrough", line.trim().slice(0, 80));
  }

  // 6. 硬编码过渡时长（<style> 声明 + 模板/脚本中 :style 绑定与 JS 字符串）
  for (const line of styles.split("\n")) {
    const t = line.match(/(transition|transition-duration|animation-duration)\s*:[^;]*/);
    if (t && /\d+m?s\b/.test(t[0]) && !t[0].includes("var(")) {
      push("hardcoded-transition", t[0].trim().slice(0, 80));
    }
  }
  for (const line of `${template}\n${script}`.split("\n")) {
    if (!/transition/i.test(line) || line.includes("var(")) continue;
    const quoted = line.match(/["'`][^"'`]*\b\d+(?:\.\d+)?m?s\b[^"'`]*["'`]/);
    if (quoted) push("hardcoded-transition", line.trim().slice(0, 80));
  }

  // 7. 组件内暗色覆盖白名单
  if (styles.includes('[data-theme="dark"]') && !DARK_THEME_WHITELIST.has(rel)) {
    push("dark-theme-override", "应迁移至 token 层或进白名单");
  }

  // 8. 模板 CJK 用户文案（文本节点 + 常见用户可见属性）
  const cjk = /[\u4e00-\u9fff]/;
  for (const m of template.matchAll(/>([^<>]*[\u4e00-\u9fff][^<>]*)</g)) {
    const text = m[1].trim();
    // 跳过 Mustache 表达式包裹的纯插值（其中的 CJK 常为 i18n 之外的历史存量，仍报告）
    if (text) push("template-cjk", `文本: ${text.slice(0, 40)}`);
  }
  for (const m of template.matchAll(
    /\s(placeholder|title|label|aria-label|alt|empty-text|description)="([^"]*[\u4e00-\u9fff][^"]*)"/g,
  )) {
    push("template-cjk", `属性 ${m[1]}: ${m[2].slice(0, 40)}`);
  }
  // cjk 变量仅用于正则构建，避免 lint 误报未使用
  void cjk;

  // 9. 硬编码 i18n：用户可见属性上的**字面量**英文文案
  //
  // ⚠️ §8 只拦 CJK，英文硬编码会静默通过。`aria-label="Clear selection"` 这类写法
  // 对读屏是纯英文，中文界面下同样念英文，而且**不报任何错**——它既不会被 lint 抓到、
  // 也不会被测试覆盖，只有真正用读屏走一遍才会发现。
  //
  // 只匹配**未绑定**的字面量：`:aria-label="t(...)"` 在源码里是 `:aria-label="..."`，
  // 属性名前是 `:` 而不是空白，正则的 `\s` 天然把它排除在外。
  // 值域再过一层「像散文」判定，跳过 `#ffffff` / `rgba(...)` / `100%` 这类符号型占位。
  const PROSE_LIKE = /^[A-Za-z][A-Za-z0-9 ,.'’!?()\-/&%:]*$/;
  for (const m of template.matchAll(
    /\s(placeholder|title|label|aria-label|alt|empty-text|description)="([^"]*)"/g,
  )) {
    if (!PROSE_LIKE.test(m[2])) continue;
    push("literal-i18n-attr", `${m[1]}: ${m[2].slice(0, 40)}`);
  }
}

// ---------- 基线比对 ----------
const updateBaseline = process.argv.includes("--update-baseline");
let baseline = [];
if (existsSync(BASELINE_FILE)) {
  baseline = JSON.parse(readFileSync(BASELINE_FILE, "utf-8")).entries ?? [];
}
const baselineSet = new Set(baseline);

if (updateBaseline) {
  writeFileSync(
    BASELINE_FILE,
    `${JSON.stringify({ entries: [...violations].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)) }, null, 2)}\n`,
  );
  console.log(`📝 Baseline updated: ${violations.size} entries`);
  process.exit(0);
}

const fresh = [...violations].filter((v) => !baselineSet.has(v));
const stale = baseline.filter((v) => !violations.has(v));

for (const v of fresh) console.error(`❌ [naming] ${v}`);
if (stale.length > 0) {
  console.log(
    `ℹ️  ${stale.length} baseline entries no longer match (fixed) — prune with --update-baseline`,
  );
}

console.log(
  `Naming guard: ${violations.size} current, ${violations.size - fresh.length} baselined, ${fresh.length} new`,
);

if (fresh.length > 0) {
  console.error(`\n❌ ${fresh.length} new naming violations (see CODING_STANDARDS.md §9).`);
  process.exit(1);
}
console.log("✅ Naming guard passed");
