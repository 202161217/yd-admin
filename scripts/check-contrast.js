/**
 * 对比度守卫 — CI 阻断脚本
 *
 * 背景：本仓库曾发生一次真实的 a11y 缺陷 —— 用户消息气泡在暗色主题下用
 * `linear-gradient(135deg, #818cf8, #a78bfa)`（浅紫）+ `color: #ffffff`，
 * 实测白字对比度只有 2.72:1，连 WCAG 大字阈值 3.0:1 都不到。
 * 而 `tests/` 里**零对比度断言**（无 visual / snapshot 回归），
 * 纯色改渐变也不会让任何测试变红 —— 也就是说这类缺陷可以静默存活。
 *
 * 本脚本把「文字色 vs 背景色」的对比度检查提前到构建期。
 *
 * ⚠️ 设计原则：**绝不能恒真自证**。
 * 反例（错误做法）：
 *     expect(contrast("#2563eb", "#ffffff")).toBeGreaterThan(4.5)
 * —— 这种写法和实现里硬编码同一个 #2563eb，改坏了也永远为真。
 * 本脚本的做法是：
 *   ① 从**真实的 CSS 令牌文件**里正则解析出颜色值（不硬编码期望值）；
 *   ② 做变量解析（`var(--x)` 递归到字面量），拿**解析结果**去算对比度；
 *   ③ 若某个参与项解析不出来，直接报错而不是跳过（防止漏测）。
 *
 * 检查项：
 *   1. 用户消息气泡：文字色 vs 气泡底色（渐变时取**最亮停靠点**作为最坏情形）。
 *   2. 发送按钮 / 主按钮：白字 vs 强调色底。
 *   3. 令牌存在性：若某令牌在 :root 与 [data-theme="dark"] 均无法解析为颜色，报错。
 */
import { readFileSync } from "fs";
import { join, resolve } from "path";

const ROOT = resolve(import.meta.dirname, "..");
const TOKENS_DIR = join(ROOT, "src", "styles", "tokens");

// ── 1. 颜色工具 ──────────────────────────────────────────────────────
/** 解析 #rgb / #rrggbb / rgb() / rgba() → {r,g,b,a}；无法识别返回 null */
function parseColor(raw) {
  if (typeof raw !== "string") return null;
  const s = raw.trim();

  const hex = s.match(/^#([0-9a-f]{3,8})$/i);
  if (hex) {
    let h = hex[1];
    if (h.length === 3 || h.length === 4) {
      h = h
        .split("")
        .map((c) => c + c)
        .join("");
    }
    if (h.length !== 6 && h.length !== 8) return null;
    const n = (i) => parseInt(h.slice(i, i + 2), 16);
    return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) / 255 : 1 };
  }

  const fn = s.match(/^rgba?\(\s*([^)]+)\)$/i);
  if (fn) {
    const parts = fn[1]
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map((p) => (p.endsWith("%") ? (parseFloat(p) / 100) * 255 : parseFloat(p)));
    if (parts.length < 3 || parts.some((v) => Number.isNaN(v))) return null;
    return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
  }

  return null;
}

/** sRGB 相对亮度（WCAG 2.1） */
function luminance({ r, g, b }) {
  const f = (c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

/** 把半透明色按 alpha 混到不透明背景上 */
function flatten(fg, bg) {
  if (fg.a >= 1) return fg;
  return {
    r: fg.r * fg.a + bg.r * (1 - fg.a),
    g: fg.g * fg.a + bg.g * (1 - fg.a),
    b: fg.b * fg.a + bg.b * (1 - fg.a),
    a: 1,
  };
}

/**
 * WCAG 对比度。
 * ⚠️ 半透明**底色**必须先混到主题基色上再算 —— 否则会拿
 * `rgba(...,0.12)` 的原始 RGB 当实色底，算出完全错误的比值
 * （实测曾把 success 的 4.79 误算成 1.24）。
 * @param fg 文字色（可半透明）
 * @param bg 底色（可半透明，需 base 才能落地）
 * @param base bg 为半透明时混入的不透明基色
 */
function contrast(fg, bg, base) {
  const solidBg = bg.a >= 1 ? bg : flatten(bg, base);
  const solidFg = flatten(fg, solidBg);
  const l1 = luminance(solidFg);
  const l2 = luminance(solidBg);
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

// ── 2. 解析真实 CSS 令牌 ─────────────────────────────────────────────
/** 从 tokens/ 下所有 css 里抽出 `--name: <value>`（按出现顺序，后者覆盖前者） */
function loadTokenScopes() {
  // ⚠️ legacy.css 必须在内：`--yd-color-bg-primary` 等兼容别名只定义在那里，
  // 不读它就会把「别名存在但没读到」误报为「无法解析」。
  const files = [
    "color.css",
    "semantic.css",
    "component.css",
    "legacy.css",
    "ai.css",
    "themes.css",
  ];
  /** scopes[bucket][token] = 原始值字符串 */
  const root = new Map();
  const dark = new Map();

  for (const f of files) {
    let text;
    try {
      text = readFileSync(join(TOKENS_DIR, f), "utf-8");
    } catch {
      continue;
    }
    // 先剥掉注释，否则注释文本会被 `([^{}]+)\{` 当成"选择器"匹配进来
    const clean = text.replace(/\/\*[\s\S]*?\*\//g, "");
    const blockRe = /([^{}]+)\{([^{}]*)\}/g;
    for (const m of clean.matchAll(blockRe)) {
      const sel = m[1].trim();
      const body = m[2];

      /* 主题态判定 —— 本仓库实际有**三种**，必须分开：
       *   ① 显式暗色：`[data-theme="dark"]`            → dark
       *   ② OS 暗色：  `:root:not([data-theme])`        → dark
       *      ⚠️ 极易误判：它字面上含 `[data-theme]`，但语义是"**未**显式设主题
       *      且系统偏好暗色"。早先把 /\[data-theme=["']?dark/ 当判据，它不匹配
       *      该选择器 → 被归入 root → 暗色值污染浅色基线，
       *      导致浅色侧算出 1.31:1（实际 4.79）这类完全错误的结论。
       *   ③ 显式浅色 / 根：`:root`、`[data-theme="light"]`、`:root, [data-theme="light"]`
       *      → root
       *   （corporate 主题不在检查范围：它只改侧边栏，正文区同 light）
       */
      const isExplicitDark = /\[data-theme=["']?dark["']?\]/.test(sel);
      const isOsDark = /:root\s*:not\(\s*\[data-theme\]\s*\)/.test(sel);
      const isRoot = /:root|\[data-theme=["']?light["']?\]/.test(sel);
      if (!isExplicitDark && !isOsDark && !isRoot) continue;

      const bucket = isExplicitDark || isOsDark ? dark : root;
      for (const d of body.matchAll(/(--yd-[a-z0-9-]+)\s*:\s*([^;]+)/g)) {
        bucket.set(d[1], d[2].trim());
      }
    }
  }
  return { root, dark };
}

const scopes = loadTokenScopes();

/** 递归解析 `var(--x, fallback)` 到字面量颜色；解析不出返回 null
 *
 * ⚠️ 主题无关令牌（如 --yd-ai-on-accent）只在 :root 定义，dark 块里没有。
 * 因此 dark 作用域下查不到时必须**回落到 root**，否则会误报「解析失败」，
 * 把「主题无关」当成「缺失」。
 */
function resolveColor(name, bucket, depth = 0, fallbackBucket = null) {
  if (depth > 12) return null; // 防循环
  let raw = bucket.get(name);
  if (raw === undefined && fallbackBucket) raw = fallbackBucket.get(name);
  if (raw === undefined) return null;

  const varRe = /var\(\s*(--[a-z0-9-]+)\s*(?:,\s*([^)]*))?\)/i;
  const vm = raw.match(varRe);
  if (vm) {
    const inner = resolveColor(vm[1], bucket, depth + 1, fallbackBucket);
    if (inner) return inner;
    if (vm[2]) return parseColor(vm[2]);
    return null;
  }
  return parseColor(raw);
}

/** 渐变里取**最亮**停靠点（最坏情形 = 白字最看不清的那一端） */
function resolveGradientWorst(name, bucket, fallbackBucket = null) {
  let raw = bucket.get(name);
  if (raw === undefined && fallbackBucket) raw = fallbackBucket.get(name);
  if (raw === undefined) return null;
  // 先做一层 var() 展开，再收集颜色字面量
  const expanded = raw.replace(/var\(\s*(--[a-z0-9-]+)\s*(?:,\s*([^)]*))?\)/gi, (_, n, fb) => {
    const c = resolveColor(n, bucket, 0, fallbackBucket);
    return c
      ? `rgb(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)})`
      : fb || "";
  });
  const colors = [...expanded.matchAll(/#[0-9a-f]{3,8}|rgba?\([^)]*\)/gi)]
    .map((m) => parseColor(m[0]))
    .filter(Boolean);
  if (colors.length === 0) return null;
  return colors.reduce((worst, c) => (luminance(c) > luminance(worst) ? c : worst));
}

// ── 3. 待检项（从真实令牌取色，不硬编码） ───────────────────────────
/**
 * 每项：{ label, fg, bg, kind, min }
 *   fg / bg 是**令牌名数组**（按序尝试，取第一个能解析的）
 * 说明：这些**令牌名**是断言的目标（实现必须提供它们），
 *   但**颜色值**全部来自解析，因此改坏令牌值会让本守卫失败。
 *   检查项的选取依据 = `grep -rn "yd-ai-on-accent" src/components/` 的真实用法，
 *   不是臆造的搭配（否则会写出「恒真自证」的空壳断言）。
 */
const CHECKS = [
  {
    // chat-bubble.css：用户气泡文字色 vs 气泡底色。
    // v0.6.0 起气泡为「浅底 + 深字」，文字色走 --yd-chat-user-bubble-fg
    // （原设计是「饱和底 + --yd-ai-on-accent 白字」，已废弃）。
    label: "用户消息气泡（浅色）",
    fg: ["--yd-chat-user-bubble-fg"],
    bg: ["--yd-chat-user-bubble-bg", "--yd-chat-user-bubble-start"],
    kind: "gradient",
    min: 4.5, // 正文级小字 → AA
  },
  {
    label: "用户消息气泡（暗色）",
    fg: ["--yd-chat-user-bubble-fg"],
    bg: ["--yd-chat-user-bubble-bg", "--yd-chat-user-bubble-start"],
    kind: "gradient",
    min: 4.5,
  },
  {
    // tool-call.css：审批按钮（批准 / 拒绝）文字 vs 按钮底色。
    // v0.6.0 起为 muted 语义底 + 深/浅语义字（原为误指 blue-500 的实心底 + 语义字，
    // 蓝底压绿/红字，既无关联又不可读）。
    label: "审批按钮·批准（浅色）",
    fg: ["--yd-tool-status-success-fg"],
    bg: ["--yd-tool-status-success-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    label: "审批按钮·批准（暗色）",
    fg: ["--yd-tool-status-success-fg"],
    bg: ["--yd-tool-status-success-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    label: "审批按钮·拒绝（浅色）",
    fg: ["--yd-tool-status-error-fg"],
    bg: ["--yd-tool-status-error-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    label: "审批按钮·拒绝（暗色）",
    fg: ["--yd-tool-status-error-fg"],
    bg: ["--yd-tool-status-error-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    // copilot.css L26：白色图标压在品牌渐变上
    label: "Copilot 悬浮球图标（浅色）",
    fg: ["--yd-ai-on-accent"],
    bg: ["--yd-ai-gradient"],
    kind: "gradient",
    min: 3.0, // 图标（非正文）→ AA 大字/图形阈值
  },
  {
    label: "Copilot 悬浮球图标（暗色）",
    fg: ["--yd-ai-on-accent"],
    bg: ["--yd-ai-gradient"],
    kind: "gradient",
    min: 3.0,
  },
  {
    // tool-ui.css L33~L58：状态胶囊（12px 正文字）→ AA 4.5
    label: "工具状态胶囊·默认（浅色）",
    fg: ["--yd-tool-status-neutral-fg"],
    bg: ["--yd-tool-status-neutral-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    label: "工具状态胶囊·默认（暗色）",
    fg: ["--yd-tool-status-neutral-fg"],
    bg: ["--yd-tool-status-neutral-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    label: "工具状态胶囊·成功（浅色）",
    fg: ["--yd-tool-status-success-fg"],
    bg: ["--yd-tool-status-success-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    label: "工具状态胶囊·成功（暗色）",
    fg: ["--yd-tool-status-success-fg"],
    bg: ["--yd-tool-status-success-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    label: "工具状态胶囊·失败（浅色）",
    fg: ["--yd-tool-status-error-fg"],
    bg: ["--yd-tool-status-error-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    label: "工具状态胶囊·失败（暗色）",
    fg: ["--yd-tool-status-error-fg"],
    bg: ["--yd-tool-status-error-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    label: "工具状态胶囊·运行中（浅色）",
    fg: ["--yd-tool-status-running-fg"],
    bg: ["--yd-tool-status-running-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    label: "工具状态胶囊·运行中（暗色）",
    fg: ["--yd-tool-status-running-fg"],
    bg: ["--yd-tool-status-running-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    label: "工具状态胶囊·待批准（浅色）",
    fg: ["--yd-tool-status-approval-fg"],
    bg: ["--yd-tool-status-approval-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    label: "工具状态胶囊·待批准（暗色）",
    fg: ["--yd-tool-status-approval-fg"],
    bg: ["--yd-tool-status-approval-bg"],
    kind: "plain",
    min: 4.5,
  },
];

// ── 4. 执行 ──────────────────────────────────────────────────────────
const problems = [];
let checked = 0;

/** 主题基色：半透明底色的最终落地色（浅色=白卡片，暗色=暗卡片） */
const THEME_BASE = { root: parseColor("#ffffff"), dark: parseColor("#1f2937") };

for (const check of CHECKS) {
  const isDark = check.label.includes("暗色");
  const bucket = isDark ? scopes.dark : scopes.root;
  // dark 作用域回落 root：主题无关令牌（--yd-ai-on-accent）与
  // 「只在根定义、靠指向的底层令牌随主题变」的语义令牌（--yd-tool-status-*）
  // 都只在 :root 定义。缺了这条回落会把「主题无关」误判成「缺失」。
  const fallback = isDark ? scopes.root : null;
  const bucketName = isDark ? "dark" : "root";
  const base = THEME_BASE[bucketName];

  const pick = (names) => {
    for (const n of names) {
      const c =
        check.kind === "gradient"
          ? resolveGradientWorst(n, bucket, fallback)
          : resolveColor(n, bucket, 0, fallback);
      if (c) return { name: n, color: c };
    }
    return null;
  };

  const fg = pick(check.fg);
  const bg = pick(check.bg);

  if (!fg || !bg) {
    problems.push(
      `${check.label}：无法解析 ${
        !fg ? `文字色 ${check.fg.join("/")}` : `底色 ${check.bg.join("/")}`
      }（在 ${bucketName} 作用域下未找到可解析为颜色的定义）`,
    );
    continue;
  }

  const ratio = contrast(fg.color, bg.color, base);
  checked++;
  const pass = ratio >= check.min;
  const line =
    `${pass ? "  " : "❌"} ${check.label}: ` +
    `${bg.name}(${bucketName}) vs ${fg.name} = ${ratio.toFixed(2)}:1 ` +
    `(≥${check.min})`;
  if (pass) {
    console.log(line);
  } else {
    console.error(line);
    problems.push(
      `${check.label} 对比度 ${ratio.toFixed(2)}:1 低于阈值 ${check.min}:1 —— ` +
        `文字在背景上不可读（WCAG 2.1 AA）。`,
    );
  }
}

// ── 3. 令牌语义守卫（命名 vs 实际取值） ───────────────────────────────
//
// 背景：本仓库发生过的另一类静默缺陷 —— **令牌名撒谎**。
// `--yd-color-bg-primary` 的 `bg` 后缀明确表示「背景/表面」，与同族的
// `--yd-color-bg-secondary`(elevated 白) / `--yd-color-bg-tertiary`(overlay 灰)
// 同类；但它历史上被指向 `--yd-color-primary-500`（#3b82f6 纯蓝），于是
// 5 处当成「白色表面」消费的组件全渲染成**蓝色实心块**
// （附件 chip / 删除圆钮、prompt 命令菜单、会话回底浮钮、AI 反馈浮层）。
// 这类错误 CSS 不报错、happy-dom 不算样式，纯靠肉眼才能发现。
//
// 断言：以 `-bg-` 为语义片的令牌，解析结果**不得**是「高饱和的品牌色」——
// 具体判据 = 该颜色与主题基底（白 / 暗底）的对比度必须 < 1.5（即"接近表面"），
// 而 brand-blue #3b82f6 对白底是 3.68，会稳稳触发。
/** 令牌名（可含 var 链）→ 期望「看起来像表面」的令牌清单 */
const SURFACE_NAMED_TOKENS = [
  "--yd-color-bg-primary",
  "--yd-color-bg-secondary",
  "--yd-color-bg-tertiary",
];
/** 表面判据：与白底对比度上限（越低越"像表面"；蓝色 #3b82f6 = 3.68 必超） */
const SURFACE_MAX_CONTRAST = 1.5;

const BASE_WHITE = parseColor("#ffffff");
for (const token of SURFACE_NAMED_TOKENS) {
  const c = resolveColor(token, scopes.root);
  if (!c) {
    problems.push(`${token} 名为表面令牌却无法解析为颜色（改名或改值后请同步本守卫）。`);
    continue;
  }
  const ratio = contrast(c, BASE_WHITE);
  if (ratio >= SURFACE_MAX_CONTRAST) {
    problems.push(
      `${token} 名字是"背景表面"，实际取值却对白底有 ${ratio.toFixed(2)}:1 —— ` +
        `这是**品牌色**，不是表面色。历史上它被误指 blue-500，导致 5 处组件渲染成蓝色实心块。`,
    );
  }
}

for (const p of problems) console.error(`❌ [contrast] ${p}`);

if (problems.length > 0) {
  console.error(
    `\n❌ 对比度守卫失败：文字/背景对比度不足会让内容不可读，` +
      `且现有测试（happy-dom 不算样式）无法发现。请调整令牌取值。`,
  );
  process.exit(1);
}

console.log(`Contrast guard: ${checked}/${CHECKS.length} pairs checked, all above AA`);
console.log("✅ Contrast guard passed");
