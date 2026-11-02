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
 *   3. 令牌存在性：若某令牌在对应主题作用域（root / dark / corporate）
 *      无法解析为颜色，报错。
 *
 * 主题态：root（浅色）/ dark（暗色）/ **corporate（企业）** 三态并行检查。
 *   corporate 于 2026-11-03 纳入 —— 此前被跳过（理由「只改侧边栏，正文同 light」），
 *   但侧边栏正是它改的部分，跳过等于对这块零覆盖；纳入后立刻抓出
 *   `--yd-layout-sidebar-fg-muted` 3.65:1 的既有缺陷。
 */
import { existsSync, readFileSync } from "fs";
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
  const corporate = new Map();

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
       *   ④ 企业主题：`[data-theme="corporate"]` → corporate
       *      ⚠️ 2026-11-03 起纳入检查。此前注释称「corporate 只改侧边栏，
       *      正文区同 light」故跳过 —— 但**侧边栏正是它改的部分**，跳过等于
       *      对这块零覆盖。实测立刻抓出 muted 文字 3.65:1（低于 AA 4.5）。
       *      corporate 是「侧边栏深色 + 正文浅色」的混合主题，因此其 bucket
       *      需要回落 root 来解析正文区令牌（与 dark 回落 root 同理）。
       */
      const isExplicitDark = /\[data-theme=["']?dark["']?\]/.test(sel);
      const isCorporate = /\[data-theme=["']?corporate["']?\]/.test(sel);
      const isOsDark = /:root\s*:not\(\s*\[data-theme\]\s*\)/.test(sel);
      const isRoot = /:root|\[data-theme=["']?light["']?\]/.test(sel);
      // corporate 判定必须排在 isRoot 之前 —— 它的选择器不含 :root/light，
      // 但保持显式顺序便于日后维护
      if (!isExplicitDark && !isCorporate && !isOsDark && !isRoot) continue;

      const bucket = isCorporate ? corporate : isExplicitDark || isOsDark ? dark : root;
      for (const d of body.matchAll(/(--yd-[a-z0-9-]+)\s*:\s*([^;]+)/g)) {
        bucket.set(d[1], d[2].trim());
      }
    }
  }
  return { root, dark, corporate };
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

  /* ⚠️ `color-mix(in srgb, <color> N%, transparent)` 必须先于 var() 处理 ——
   * 否则下面那条 var() 正则会把内层 `var(--yd-color-primary)` 单独抠出来
   * 并直接 return，**静默丢掉 N% 的混合比例**，得到一个完全不同的颜色：
   *   真实值 = rgba(59,130,246,0.2) 混白底 ≈ #d8e6fd（亮度 0.783）
   *   漏算值 = #3b82f6 不透明       （亮度 0.261）
   * 两者算出的对比度相差 3 倍以上，且方向不确定（可能假失败也可能假通过）。
   * 本仓库 `--yd-prompt-input-selection-bg` 等令牌用的就是这种写法。
   * 目前只支持 `in srgb` + `transparent` 目的地（本仓库的唯一形态）；
   * 出现其它形态时返回 null → 报「无法解析」而不是给出错误数字。 */
  const mixRe = /^color-mix\(\s*in\s+srgb\s*,\s*([\s\S]+?)\s+([\d.]+)%\s*,\s*transparent\s*\)$/i;
  const mm = raw.trim().match(mixRe);
  if (mm) {
    const innerVar = mm[1].match(varRe);
    let inner = null;
    if (innerVar) {
      inner = resolveColor(innerVar[1], bucket, depth + 1, fallbackBucket);
      if (!inner && innerVar[2]) inner = parseColor(innerVar[2]);
    } else {
      inner = parseColor(mm[1]);
    }
    if (!inner) return null;
    const pct = parseFloat(mm[2]) / 100;
    if (Number.isNaN(pct)) return null;
    // 保留 alpha：后续 contrast() 会按主题基色 flatten 它
    return { r: inner.r, g: inner.g, b: inner.b, a: inner.a * pct };
  }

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
    return c ? `rgb(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)})` : fb || "";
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
  // ── 以下 9 组由「检查项自动发现」（审计 #10）补出 ──────────────────
  // 这些 fg/bg 兄弟对**一直存在但从未被检查**。自动发现上线后立刻报出来，
  // 实测均已 ≥AA（见各行括号内的历史实测值），故补为正式断言防回归。
  {
    // 自动发现：--yd-code。代码块深底 + 浅字。实测 11.25:1
    label: "代码块（浅色）",
    fg: ["--yd-code-fg"],
    bg: ["--yd-code-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    label: "代码块（暗色）",
    fg: ["--yd-code-fg"],
    bg: ["--yd-code-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    // 自动发现：--yd-tooltip。neutral-800 底 + inverse 字。实测 14.68:1
    label: "Tooltip（浅色）",
    fg: ["--yd-tooltip-fg"],
    bg: ["--yd-tooltip-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    label: "Tooltip（暗色）",
    fg: ["--yd-tooltip-fg"],
    bg: ["--yd-tooltip-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    // 自动发现：--yd-popover。surface-overlay 底 + text-default 字。实测 17.74:1
    label: "Popover（浅色）",
    fg: ["--yd-popover-fg"],
    bg: ["--yd-popover-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    label: "Popover（暗色）",
    fg: ["--yd-popover-fg"],
    bg: ["--yd-popover-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    // 自动发现：--yd-layout-sidebar。浅色下 surface-default + text-default（实测 17+）；
    // 暗色 #1f2937 + #f9fafb 实测 14.05:1
    label: "侧边栏（浅色）",
    fg: ["--yd-layout-sidebar-fg"],
    bg: ["--yd-layout-sidebar-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    label: "侧边栏（暗色）",
    fg: ["--yd-layout-sidebar-fg"],
    bg: ["--yd-layout-sidebar-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    // 企业主题侧边栏：深蓝 #0060ab + 白字（实测 6.44:1）。
    // 注意 corporate 的 --yd-layout-sidebar-bg 是**不透明**的 #0060ab，
    // 与 dark 的深灰底不同源，故必须单独列一条（不能复用浅色/暗色项）。
    label: "侧边栏（企业）",
    fg: ["--yd-layout-sidebar-fg"],
    bg: ["--yd-layout-sidebar-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    // 企业主题侧边栏**次要文字**：placeholder / 搜索空态 / footer / 折叠触发器
    // 以及菜单项次要文字（menu-item-content.css 消费同一变量）。
    // ⚠️ 2026-11-03 本项首次加入时实测 rgba(255,255,255,0.65) on #0060ab
    //   = 3.65:1，低于 AA 4.5 —— 也就是说企业主题下这些文字一直不达标，
    //   而当时守卫只查 fg/bg 不查 fg-muted，缺陷静默存活。
    //   修法：alpha 提到 0.82（白字更实，底不变），实测 4.86:1。
    //   0.80 是最小达标值（4.71:1），取 0.82 留一点余量防未来背景色微调跌破。
    label: "侧边栏次要文字（企业）",
    fg: ["--yd-layout-sidebar-fg-muted"],
    bg: ["--yd-layout-sidebar-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    // 企业主题侧边栏**激活项**：与上面「侧边栏次要文字（企业）」是两组不同配色。
    // corporate 显式覆盖了 active-bg(#004d8a) / active-fg(#ffffff)，
    // 白字压深蓝实测 8.65:1（themes.css 注释记录的历史人工核算值，此处由守卫复核）。
    label: "侧边栏激活项（企业）",
    fg: ["--yd-layout-sidebar-active-fg"],
    bg: ["--yd-layout-sidebar-active-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    // 自动发现：--yd-chat-assistant-avatar。AI 头像缩写的字 vs 头像底。
    // ⚠️ 2026-09-29 修正：本条注释原写「浅色 #2563eb on #eff6ff 实测 4.75」，
    //   **是错的** —— 那组值来自 component.css，但 ai.css 的别名层加载更晚
    //   （component → legacy → ai），`:root` 特异性相同时**后声明者赢**，
    //   实际生效的是 `--yd-chat-assistant-avatar-bg: var(--yd-ai-accent-soft)`
    //   = rgba(37,99,235,0.1)（混白底 ≈ #e9effd，比不透明的 #eff6ff **更浅**）。
    //   于是原前景 #2563eb 实测仅 **4.50:1**，恰好卡在 4.5 门槛上 → 守卫报出。
    //   修法 = 前景改指 `--yd-ai-accent-strong`（#1d4ed8）→ 5.83:1。
    // ⚠️ 教训：写「实测值」进注释前必须确认**是哪个文件的值最终生效**，
    //   否则注释本身会变成误导后人的假证据。
    label: "AI 助手头像缩写（浅色）",
    fg: ["--yd-chat-assistant-avatar-fg"],
    bg: ["--yd-chat-assistant-avatar-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    label: "AI 助手头像缩写（暗色）",
    fg: ["--yd-chat-assistant-avatar-fg"],
    bg: ["--yd-chat-assistant-avatar-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    // 自动发现：--yd-ai-code。跟随主题的**浅色系**代码块（AI 消息正文内）。
    label: "AI 消息内代码块（浅色）",
    fg: ["--yd-ai-code-fg"],
    bg: ["--yd-ai-code-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    label: "AI 消息内代码块（暗色）",
    fg: ["--yd-ai-code-fg"],
    bg: ["--yd-ai-code-bg"],
    kind: "plain",
    min: 4.5,
  },
  // ── 以下 2 组是上一轮「自动发现」的漏网之鱼（2026-09-29 补齐）────────
  // 上一轮只补了 6 组，漏掉这两组；守卫再次报出，说明「发现 → 补断言」
  // 这一步本身没有守卫兜底，只能靠看输出。补完后 uncovered = 0。
  {
    // 侧边栏**当前激活项**（与上面的「侧边栏」是两组不同配色：
    // 那对管常态文字，这对管选中态高亮）。
    // 实测修前 浅 4.24 / 暗 4.42（**两态皆不达标**）→ 压深/提亮一档后 5.49 / 6.26。
    label: "侧边栏激活项（浅色）",
    fg: ["--yd-layout-sidebar-active-fg"],
    bg: ["--yd-layout-sidebar-active-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    label: "侧边栏激活项（暗色）",
    fg: ["--yd-layout-sidebar-active-fg"],
    bg: ["--yd-layout-sidebar-active-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    // PromptInput 内文本选中高亮：底色是
    // `color-mix(in srgb, var(--yd-color-primary) 20%, transparent)`。
    // 注意 `--yd-color-primary` 明暗两态不同（浅 #3b82f6 / 暗 #60a5fa），
    // 故混出的底色也不同 —— 两态都要断言。
    // 实测 浅 14.07 / 暗 9.83，余量充足（选中态是"高亮"语义，天然高对比）。
    label: "输入器文本选中（浅色）",
    fg: ["--yd-prompt-input-selection-fg"],
    bg: ["--yd-prompt-input-selection-bg"],
    kind: "plain",
    min: 4.5,
  },
  {
    label: "输入器文本选中（暗色）",
    fg: ["--yd-prompt-input-selection-fg"],
    bg: ["--yd-prompt-input-selection-bg"],
    kind: "plain",
    min: 4.5,
  },
];

// ── 4. 执行 ──────────────────────────────────────────────────────────
const problems = [];
let checked = 0;

/** 主题基色：半透明底色的最终落地色（浅色=白卡片，暗色=暗卡片，企业=正文浅色） */
const THEME_BASE = {
  root: parseColor("#ffffff"),
  dark: parseColor("#1f2937"),
  // corporate = 侧边栏深蓝 + 正文浅色（themes.css 注释：「内容区域与 light 主题一致」），
  // 故正文区基色与 root 同为白；侧边栏自身的半透明色由检查项显式给出不透明底解析。
  corporate: parseColor("#ffffff"),
};

for (const check of CHECKS) {
  // 主题判定从 label 推导 —— 三种主题必须显式可区分。
  // ⚠️ 判据顺序有意义：「暗色」与「企业」都是非浅色桶，但基底不同
  // （dark 基底 #1f2937 / corporate 基底 #ffffff —— corporate 正文区同 light）。
  const isCorporate = check.label.includes("企业");
  const isDark = !isCorporate && check.label.includes("暗色");
  const bucket = isCorporate ? scopes.corporate : isDark ? scopes.dark : scopes.root;
  // dark / corporate 作用域回落 root：主题无关令牌（--yd-ai-on-accent）与
  // 「只在根定义、靠指向的底层令牌随主题变」的语义令牌（--yd-tool-status-*）
  // 都只在 :root 定义。缺了这条回落会把「主题无关」误判成「缺失」。
  // corporate 尤其需要回落：它只覆盖侧边栏那 8 个变量，其余全部继承 light。
  const fallback = isCorporate || isDark ? scopes.root : null;
  const bucketName = isCorporate ? "corporate" : isDark ? "dark" : "root";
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

// ── 4. 检查项自动发现（审计 #10）───────────────────────────────────────
//
// 背景：上面的 `CHECKS` 是**手工枚举**的。新加一对
// `--yd-foo-fg` / `--yd-foo-bg` 配色时，若没人记得往 CHECKS 里补一条，
// 守卫会静默放过 —— 新配色**永不被覆盖**，且失败时毫无提示。
//
// 做法：从真实令牌文件里**自动发现**所有形如 `<prefix>-fg` / `<prefix>-bg`
// 的兄弟对，与 CHECKS 已覆盖的集合比对：
//   - 已覆盖 → 正常
//   - **未覆盖 → 报错**（要求补 CHECKS 条目，或加入豁免清单并写明理由）
//
// ⚠️ 本项刻意「宁严勿宽」：默认报错而非默认放行。理由是「没被检查」比
// 「检查失败」更危险 —— 后者会红，前者只会让新配色悄悄上线。
// 豁免必须**显式**写进 EXEMPT_PAIR_PREFIXES 并附理由，避免"自动通过"重新出现。

/** CHECKS 里已覆盖的令牌名（fg / bg 两侧都算） */
const coveredTokens = new Set();
for (const check of CHECKS) {
  for (const n of check.fg) coveredTokens.add(n);
  for (const n of check.bg) coveredTokens.add(n);
}

/**
 * 有意豁免的 `<prefix>`（不是"没检查"，而是"不适用对比度断言"）。
 * 每条都要能一句话说清「为什么这组不需要前景/背景对比度检查」。
 */
const EXEMPT_PAIR_PREFIXES = new Map([
  // ── 渐变端点：作前景无意义，只能作背景（其上的前景由 -fg 项单独断言）──
  ["--yd-ai-gradient", "渐变定义本身不是前景色"],
  ["--yd-chat-user-bubble-start", "用户气泡渐变端点，非独立前景"],
  ["--yd-chat-user-bubble-end", "用户气泡渐变端点，非独立前景"],
  // ── 原始色阶（Layer 1）不是语义配对 ──
  // ⚠️ `--yd-color-fg`(文字色阶基) 与 `--yd-color-bg`(表面色阶基) 名字上像一对，
  // 实为**两个互不相关的原始色阶**（前者派生 -muted/-subtle，后者派生
  // -elevated/-overlay）。它们不会被同时用作「文字压在同一背景上」，
  // 故不适用对比度断言。真正的语义配对在 semantic/component 层。
  ["--yd-color", "原始色阶基色，fg/bg 属两个互不相关的色阶族"],
  ["--yd-ai-provider", "厂商品牌色，无配套前景/背景语义"],
  // ── 表面/surface 族：由「令牌语义守卫」单独断言（见下方 SURFACE_NAMED_TOKENS）──
  ["--yd-color-bg-primary", "表面令牌，由语义守卫断言"],
  ["--yd-color-bg-secondary", "表面令牌，由语义守卫断言"],
  ["--yd-color-bg-tertiary", "表面令牌，由语义守卫断言"],
]);

/**
 * 原始色阶族的前缀黑名单：这些前缀下的 `-fg`/`-bg` 只是**同名后缀巧合**，
 * 不是语义配对。用于自动发现阶段的假阳性抑制。
 */
const PRIMITIVE_SCALE_PREFIXES = new Set(["--yd-color", "--yd-ai-provider"]);

/** 扫描所有令牌文件，建立「令牌名 → 定义所在文件」索引 */
const tokenDefFiles = [
  "color.css",
  "semantic.css",
  "component.css",
  "legacy.css",
  "ai.css",
  "themes.css",
].filter((f) => existsSync(join(TOKENS_DIR, f)));

const definedTokens = new Set();
for (const f of tokenDefFiles) {
  const text = readFileSync(join(TOKENS_DIR, f), "utf-8").replace(/\/\*[\s\S]*?\*\//g, "");
  for (const m of text.matchAll(/(--[a-z0-9-]+)\s*:/gi)) definedTokens.add(m[1]);
}

/**
 * 发现潜在的「前景/背景」兄弟对。
 * 判据 = 存在 `<prefix>-fg` 与 `<prefix>-bg` 同时定义 ——
 * 这是本仓库表达「语义配色的可读性搭档」的既有命名惯例
 * （`--yd-tool-status-success-fg` / `-bg`、`--yd-chat-user-bubble-fg` / `-bg`）。
 */
const discoveredPairs = new Map(); // prefix -> { fg, bg }
for (const t of definedTokens) {
  const m = t.match(/^(.*)-(fg|bg)$/);
  if (!m) continue;
  const [, prefix, side] = m;
  const entry = discoveredPairs.get(prefix) ?? {};
  entry[side] = t;
  discoveredPairs.set(prefix, entry);
}

const uncoveredPairs = [];
for (const [prefix, { fg, bg }] of [...discoveredPairs].sort((a, b) => a[0].localeCompare(b[0]))) {
  if (!fg || !bg) continue; // 只有一半不算配对
  // 原始色阶的「同名后缀巧合」不算配对
  if (PRIMITIVE_SCALE_PREFIXES.has(prefix)) continue;
  if (EXEMPT_PAIR_PREFIXES.has(prefix)) continue;
  // 需要 fg 与 bg **都**被 CHECKS 覆盖才算已检查
  if (coveredTokens.has(fg) && coveredTokens.has(bg)) continue;
  uncoveredPairs.push(`${prefix}（${fg} / ${bg}）`);
}

for (const p of uncoveredPairs) {
  problems.push(
    `发现未被检查的配色对 ${p} —— 请在 CHECKS 里补一条断言（或加进 ` +
      `EXEMPT_PAIR_PREFIXES 并写明理由）。新配色不检查 = 永远不知道它可读性是否达标。`,
  );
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
console.log(
  `  auto-discovery: ${discoveredPairs.size} fg/bg prefixes found, ` +
    `${uncoveredPairs.length} uncovered, ${EXEMPT_PAIR_PREFIXES.size} exempt`,
);
console.log("✅ Contrast guard passed");
