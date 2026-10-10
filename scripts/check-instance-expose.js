/**
 * 实例 expose 键集合守卫 — CI 阻断脚本
 *
 * 背景（2026-10-09 全量实测）：
 *   `src/components/types.ts` 里手写的 `*Instance` 接口，与组件 `defineExpose` 的实际
 *   形状可能**双向**脱节：
 *
 *     A. **声明了，但运行时不存在**（高危）—— 消费者按类型写 `ref.value.xxx()` 能编译，
 *        运行时报 `xxx is not a function` / 拿到 `undefined`。
 *        实证：`TreeInstance.selectedKeys` 等 4 个、`ConversationInstance.isAtBottom`、
 *        `BackTopInstance.visible`。
 *     B. **运行时存在，但类型没声明** —— 消费者拿不到类型，只能 `any` 或忽略。
 *        实证：`ModalInstance.getDragOffset` / `getFullscreen`、`DrawerInstance.focusFirst`、
 *        `LoadingBarInstance.getSize` / `getColor`、`LayoutInstance` 全屏四件套、
 *        `ConversationInstance.followIfAtBottom` / `getIsAtBottom` / `preserveScroll`、
 *        `TreeInstance.getIndeterminateKeys`。
 *
 *   **A 类已由编译期契约（`src/types/instance-contracts.ts`）覆盖** —— 它用
 *   `DriftedKeys` 遍历 `keyof Declared`，能抓「声明了但实现没有 / 类型不符」。
 *   但 B 类**类型层面做不到**：`InstanceType<typeof Comp>` 的 `keyof` 混入了
 *   `$attrs` / `$props` / `DefaultKeys<…>` / `keyof ComponentCustomProperties` 等内部成员，
 *   无法与「expose 的键」区分。所以 B 类由本守卫（文本层）补。
 *
 * 检查内容：
 *   ① 从两个契约文件解析出「接口 ↔ 组件」映射，再与 `types.ts` 里的 `*Instance` 对齐
 *      → **漏写契约也会报错**（契约是 A 类的唯一防线，不能悄悄漏）；
 *   ② 逐个比对「接口顶层键」与「组件 `defineExpose` 顶层键」的**双向差集**。
 *
 * 设计取舍：
 *   - **映射不靠文件名猜**：直接读契约文件里的 `import type YdXComponent from "...vue"`
 *     与 `DriftedKeys<InstanceType<typeof YdXComponent>, XInstance>` 两行 —— 单一事实来源。
 *   - **体解析按「深度 0 的分隔符（`,` `;` 换行）切段」**，不靠缩进。踩过两次坑：
 *     只按缩进会漏**简写属性**（`scrollToNode,`）；只按换行会漏**单行对象**
 *     （`defineExpose({ focus: () => x?.focus() })`）—— 两者都产生**假阳性**。
 *   - **认不出来的段一律报错，绝不静默跳过**：任何形式的展开运算符
 *     （`...foo` / `...({})` / `...(a ?? b)`）与计算键都无法静态解析 → 显式报
 *     「无法校验」，而不是当成空集合。**静默跳过 = 守卫「有时看不见」**。
 *     证伪时踩到过：`...({})` 曾被直接丢弃，注入该缺陷后守卫**照样报绿**。
 *
 * ⚠️ 与编译器交叉验证（本守卫的可靠性依据）：
 *   本守卫的**正向结果**（声明 → 实现）必须与 `vue-tsc` 的契约结论一致。
 *   2026-10-09 实测：23 个接口两侧均为「0 漂移」。**若两者结论矛盾，先怀疑本守卫**
 *   （编译器是权威）。
 *
 * ⚠️ 本守卫**不管**签名：`(percent: number) => void` vs `() => void` 这类它看不见。
 *   那由编译期契约负责。**「本守卫过了」不等于「实例类型全对了」。**
 */
import { readFileSync, existsSync } from "fs";
import { resolve, join, relative, sep } from "path";

const ROOT = resolve(import.meta.dirname, "..");
const TYPES_FILE = join(ROOT, "src/components/types.ts");
const CONTRACT_FILES = [
  join(ROOT, "src/types/table-instance-contract.ts"),
  join(ROOT, "src/types/instance-contracts.ts"),
];

/**
 * 显式豁免：**确认为「有意为之」**的键。每项必须写清原因。
 * 键格式：`<接口名>.<键名>`
 */
const EXEMPT = new Map([
  // 例：["SomeInstance.internalHelper", "组件内部联动用，故意不写进公开类型"],
]);

/** 剥注释（与 `check-config-consumers.js` 同一实现，字符串里的 `//` 不算注释）。 */
function stripComments(src) {
  let out = "";
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    if (c === '"' || c === "'" || c === "`") {
      const q = c;
      out += c;
      i++;
      while (i < n) {
        if (src[i] === "\\") {
          out += src[i] + (src[i + 1] ?? "");
          i += 2;
          continue;
        }
        out += src[i];
        if (src[i] === q) {
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    if (c === "/" && src[i + 1] === "/") {
      while (i < n && src[i] !== "\n") i++;
      continue;
    }
    if (c === "/" && src[i + 1] === "*") {
      i += 2;
      while (i < n && !(src[i] === "*" && src[i + 1] === "/")) i++;
      i += 2;
      continue;
    }
    if (c === "<" && src.startsWith("<!--", i)) {
      const end = src.indexOf("-->", i + 4);
      i = end === -1 ? n : end + 3;
      continue;
    }
    out += c;
    i++;
  }
  return out;
}

/**
 * 解析一个「体」（对象字面量或接口体）的顶层键。
 *
 * 按**深度 0 的分隔符**（`,` `;` 换行）切段，每段取首个标识符：
 *   - 具名属性 `foo: …` / `foo(…)` / `foo?: …` / `foo<T>(…)`
 *   - 简写属性 `foo,` / `foo`
 *   - `readonly` 修饰符（接口体）先剥掉再取名字
 *
 * ⚠️ **任何认不出来的段都必须进 `unparsed`，绝不允许静默跳过** ——
 * 静默跳过 = 该段里的键凭空消失 = 守卫变成「有时看不见」。
 * 证伪时踩到过：`...({})` 这种非标识符展开曾被直接丢弃，守卫**照样报绿**。
 *
 * @param opts.allowIndexSignature 接口体里的 `[k: string]: T` 是合法的，跳过不计；
 *        对象字面量里的 `[k]` 是计算键，静态不可解析 → 计入 `unparsed`。
 * @param opts.trackGenerics 是否把 `<>` 也计入深度（**只在接口体开启**）。
 *         为什么必须开：方法签名会多行换行（`Map<\n string,\n FilterState\n>`、
 *         `foo: (\n a: number,\n) => void`），不跟踪 `<>` 就会在泛型参数处被换行切碎，
 *         产生「认不出的段」。**为什么对象字面量不能开**：那里有运行时比较运算符
 *         （`if (a < b)`），`<` 会让深度永久卡住 → 后续分隔符全部失效 → 静默合并。
 */
function parseBody(body, opts = {}) {
  const keys = [];
  const spreads = [];
  const unparsed = [];
  let depth = 0;
  let angle = 0;
  let buf = "";
  const segs = [];
  const push = () => {
    segs.push(buf);
    buf = "";
  };
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if ("{[(".includes(c)) depth++;
    else if ("}])".includes(c)) depth--;
    if (opts.trackGenerics) {
      if (c === "<") angle++;
      // 跳过箭头函数的 `=>`：那个 `>` 不是泛型闭合
      else if (c === ">" && body[i - 1] !== "=") angle--;
    }
    // `angle <= 0` 而不是 `=== 0`：万一出现孤立的 `>` 也不会让深度永久卡死
    if (depth === 0 && angle <= 0 && (c === "," || c === ";" || c === "\n")) {
      push();
      continue;
    }
    buf += c;
  }
  if (buf.trim()) push();

  for (const seg of segs) {
    let t = seg
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/[^\n]*/g, "")
      .trim();
    if (!t) continue;
    // 索引签名（接口体合法）／计算键（不可静态解析）
    if (t.startsWith("[")) {
      if (opts.allowIndexSignature) continue;
      unparsed.push(t);
      continue;
    }
    // 剥 `readonly` 修饰符后继续判形
    t = t.replace(/^readonly\s+/, "");
    // 任何形式的展开运算符都不可静态解析（`...foo` / `...({})` / `...(a ?? b)`）
    if (t.startsWith("...")) {
      spreads.push(t.slice(3).trim());
      continue;
    }
    const named = /^([A-Za-z_$][\w$]*)\s*[?]?\s*[:(<]/.exec(t);
    if (named) {
      keys.push(named[1]);
      continue;
    }
    const short = /^([A-Za-z_$][\w$]*)$/.exec(t);
    if (short) {
      keys.push(short[1]);
      continue;
    }
    unparsed.push(t);
  }
  return { keys, spreads, unparsed };
}

/** 从 `text` 中 `anchor` 之后的第一个 `{…}` 体（按花括号配平）。 */
function bracedBody(text, openIndex) {
  let depth = 0;
  const start = openIndex;
  let i = openIndex;
  for (; i < text.length; i++) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}") {
      depth--;
      if (depth === 0) break;
    }
  }
  return text.slice(start + 1, i);
}

// ── 1. 收集 types.ts 里的所有 `*Instance` 接口及其顶层键 ─────────────────────
/** 收集到的问题；任一条非空 → exit 1。 */
const problems = [];
const typesText = stripComments(readFileSync(TYPES_FILE, "utf8"));
const interfaces = new Map(); // iface -> keys[]
{
  const re = /export interface (\w+Instance)\b[^{]*\{/g;
  let m;
  while ((m = re.exec(typesText))) {
    const open = m.index + m[0].length - 1;
    const parsed = parseBody(bracedBody(typesText, open), {
      allowIndexSignature: true,
      trackGenerics: true,
    });
    if (parsed.unparsed.length) {
      problems.push({
        kind: "unparsable",
        iface: m[1],
        detail:
          `src/components/types.ts 的 \`${m[1]}\` 里有本守卫认不出的成员写法：` +
          `\`${parsed.unparsed.join(" / ")}\` → 该接口的键集合不完整，**校验结果不可信**`,
      });
    }
    interfaces.set(m[1], parsed.keys);
  }
}

// ── 2. 从契约文件解析「接口 ↔ 组件」映射 ───────────────────────────────────
/** 契约文件是否显式声明了覆盖范围（用于漏写检测的提示语）。 */
const contractByIface = new Map(); // iface -> { rel, componentPath, varName }
for (const file of CONTRACT_FILES) {
  if (!existsSync(file)) continue;
  const text = stripComments(readFileSync(file, "utf8"));
  const rel = relative(ROOT, file).split(sep).join("/");

  /** `import type YdXComponent from "../components/…/x.vue";` */
  const imports = new Map(); // varName -> component 相对 src 的路径
  const impRe = /import\s+type\s+(\w+)\s+from\s+"([^"]+\.vue)"/g;
  let im;
  while ((im = impRe.exec(text))) {
    const abs = resolve(file, "..", im[2]);
    imports.set(im[1], relative(ROOT, abs).split(sep).join("/"));
  }

  /** `DriftedKeys<InstanceType<typeof YdXComponent>, XInstance>` */
  const useRe = /DriftedKeys<\s*InstanceType<typeof\s+(\w+)>\s*,\s*(\w+)\s*>/g;
  let um;
  while ((um = useRe.exec(text))) {
    const [, varName, iface] = um;
    const componentPath = imports.get(varName);
    if (!componentPath) {
      console.error(`❌ [instance-expose] ${rel}: 契约引用了未导入的组件变量 \`${varName}\``);
      process.exit(1);
    }
    contractByIface.set(iface, { rel, componentPath, varName });
  }
}

// ── 3. 逐个接口比对 ────────────────────────────────────────────────────────
let checked = 0;

for (const [iface, declared] of interfaces) {
  const contract = contractByIface.get(iface);
  if (!contract) {
    problems.push({
      kind: "missing-contract",
      iface,
      detail:
        `没有编译期契约 → 「声明了但实现里没有」这一类**完全没人检查**。` +
        `请在 src/types/instance-contracts.ts 里加：\n` +
        `       import type Yd${iface.replace(/Instance$/, "")}Component from "<组件路径>.vue";\n` +
        `       export type ${iface}Contract = AssertNoDrift<\n` +
        `         DriftedKeys<InstanceType<typeof Yd${iface.replace(/Instance$/, "")}Component>, ${iface}\n` +
        `       >;`,
    });
    continue;
  }

  const componentAbs = join(ROOT, contract.componentPath);
  if (!existsSync(componentAbs)) {
    problems.push({
      kind: "missing-file",
      iface,
      detail: `契约指向的组件不存在：${contract.componentPath}`,
    });
    continue;
  }

  const vueText = stripComments(readFileSync(componentAbs, "utf8"));
  const idx = vueText.lastIndexOf("defineExpose(");
  if (idx < 0) {
    problems.push({
      kind: "no-expose",
      iface,
      detail: `${contract.componentPath} 里没有 \`defineExpose(...)\``,
    });
    continue;
  }
  let p = vueText.indexOf("(", idx) + 1;
  while (/\s/.test(vueText[p])) p++;
  if (vueText[p] !== "{") {
    problems.push({
      kind: "unparsable",
      iface,
      detail: `${contract.componentPath} 的 \`defineExpose\` 参数不是对象字面量，无法静态校验`,
    });
    continue;
  }

  const { keys: actual, spreads, unparsed } = parseBody(bracedBody(vueText, p));
  checked++;

  if (spreads.length || unparsed.length) {
    const parts = [];
    if (spreads.length) parts.push(`展开运算符 \`...${spreads.join(", ...")}\``);
    if (unparsed.length) parts.push(`认不出的段 \`${unparsed.join(" / ")}\``);
    problems.push({
      kind: "spread",
      iface,
      detail:
        `${contract.componentPath} 的 \`defineExpose\` 含 ${parts.join(" 与 ")}，` +
        `静态不可解析 → **本守卫无法校验该组件**（请手工核对，或改为显式列举）`,
    });
    continue;
  }

  const declaredSet = new Set(declared);
  const actualSet = new Set(actual);

  const declaredOnly = declared.filter((k) => !actualSet.has(k) && !EXEMPT.has(`${iface}.${k}`));
  const actualOnly = actual.filter((k) => !declaredSet.has(k) && !EXEMPT.has(`${iface}.${k}`));

  if (declaredOnly.length) {
    problems.push({
      kind: "declared-not-exposed",
      iface,
      detail:
        `**声明了但运行时不存在**（高危：消费者按类型调用会拿到 \`undefined\`）：` +
        `${declaredOnly.join(", ")}\n` +
        `       → 二选一：① 删掉这些成员 ② 在组件里真正 expose`,
      file: contract.componentPath,
    });
  }
  if (actualOnly.length) {
    problems.push({
      kind: "exposed-not-declared",
      iface,
      detail:
        `**运行时存在但类型没声明**（消费者拿不到类型）：${actualOnly.join(", ")}\n` +
        `       → 在 src/components/types.ts 的 \`${iface}\` 里补上（签名要与实现一致）`,
      file: contract.componentPath,
    });
  }
}

// ── 4. 报告 ────────────────────────────────────────────────────────────────
if (problems.length) {
  console.error(
    `❌ [instance-expose] 发现 ${problems.length} 个问题` +
      `（共 ${interfaces.size} 个 \`*Instance\` 接口）：\n`,
  );
  for (const p of problems) {
    const label =
      p.kind === "missing-contract"
        ? "缺契约"
        : p.kind === "declared-not-exposed"
          ? "声明了但未 expose"
          : p.kind === "exposed-not-declared"
            ? "expose 了但未声明"
            : p.kind === "spread"
              ? "无法静态校验"
              : p.kind;
    console.error(`   • [${label}] ${p.iface}${p.file ? `  @ ${p.file}` : ""}`);
    console.error(`     ${p.detail}\n`);
  }
  process.exit(1);
}

const uncovered = [...interfaces.keys()].filter((k) => !contractByIface.has(k)).length;
console.log(
  `✅ Instance-expose guard passed（${interfaces.size} 个 \`*Instance\` 接口，` +
    `${checked} 个已与 \`defineExpose\` 双向比对，0 漂移，0 个缺契约）`,
);
if (uncovered) {
  console.log(`   ⚠️ 有 ${uncovered} 个接口未参与比对`);
}
