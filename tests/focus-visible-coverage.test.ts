/**
 * 焦点可见性回归：`outline: none` 的规则必须有同源的 `:focus-visible` 替代。
 *
 * 背景（第一百九十三轮，2026-11-25）：`tokens/base.css` 提供了全局
 * `*:focus-visible { outline: 2px solid … }` —— 但它被构建器压缩成
 * `:focus-visible`（特异性 0,1,0），**与组件里 `.yd-xxx { outline: none }`
 * 特异性相同**，胜负只由加载顺序决定，而组件 CSS 在后 ⇒ 组件的 `none` 胜出。
 * 于是键盘用户在这些元素上完全失去焦点指示（WCAG 2.4.7）。
 *
 * 判据（不依赖模板类名解析 —— 本库用 `e('x')` 拼类名，字面匹配会系统性漏报）：
 *   对每个样式源，取所有含 `outline: none|0` 的规则；对每条规则的选择器 S，
 *   要求同一样式源里存在一条 `:focus` / `:focus-visible` / `:focus-within`
 *   规则，其基础选择器（去掉伪类）与 S 相同、互为其前缀，或 S 是其后代选择器
 *   的前缀（父容器 `:focus-within` 补偿 —— `input` / `select` 的合法模式）。
 *
 * 为什么是「同一样式源」而不是全局：组件 CSS 按需分发（`dist/styles/*.css`），
 * 消费者可能只引其中一个文件 —— 补偿规则必须是自足的。
 */
import { describe, test, expect } from "vite-plus/test";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const SRC = join(ROOT, "src");

function walk(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function styleText(file) {
  const text = readFileSync(file, "utf8");
  if (file.endsWith(".css")) return text;
  return [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n");
}

function rules(css) {
  const body = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const out = [];
  const re = /([^{}@]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(body))) {
    const selector = m[1].trim().replace(/\s+/g, " ");
    if (!selector || /^@/.test(selector)) continue;
    out.push({ selector, body: m[2] });
  }
  return out;
}

const stripPseudo = (sel) =>
  sel
    .replace(/::?[\w-]+(\([^)]*\))?/g, "")
    .replace(/\s+/g, " ")
    .trim();

const isFocus = (sel) => /:focus(-visible|-within)?\b/.test(sel);

/**
 * 显式豁免：静态判据看不见「补偿画在哪个祖先上」。
 * 每一项都必须在源码里核实过，而不是「看起来像就放过」。
 */
const EXEMPT = [
  {
    file: "src/components/base/input/input.css",
    selector: ".yd-input",
    why: "边框迁移到 wrapper，焦点态是 .yd-input-wrapper--outlined:focus-within（同文件 129 行）",
    expectInFile: /\.yd-input-wrapper--outlined:focus-within\s*\{/,
  },
  {
    file: "src/components/base/textarea/textarea.css",
    selector: ".yd-textarea",
    why: "同 input：焦点态是 .yd-textarea-wrapper--outlined:focus-within（同文件 98 行）",
    expectInFile: /\.yd-textarea-wrapper--outlined:focus-within\s*[,\{]/,
  },
  {
    file: "src/components/base/login/login.vue",
    selector: ".yd-login__input",
    why: "焦点态画在 .yd-login__field:focus-within 容器上",
    expectInFile: /\.yd-login__input-wrapper:focus-within\s*\{/,
  },
  {
    file: "src/components/base/select/select.css",
    selector: ".yd-select__input, .yd-select__display",
    why: "焦点态是 .yd-select__control:focus-within（同文件 186-192 行）",
    expectInFile: /\.yd-select__control:focus-within/,
  },
  {
    file: "src/components/base/input-tag/input-tag.css",
    selector: ".yd-input-tag__input",
    why: "组件按 @focus 事件给根加 --focused 修饰类（input-tag.vue:26/105），容器边框高亮",
    expectInFile: /\.yd-input-tag--focused\s*\{/,
  },
  {
    file: "src/components/base/input-number/input-number.css",
    selector: ".yd-input-number__input",
    why: "焦点态画在父容器 .yd-input-number__controls:focus-within 上（本轮新增）",
    expectInFile: /\.yd-input-number__controls:focus-within\s*\{/,
  },
  {
    file: "src/components/data-display/flow-chart/components/flow-node.css",
    selector: ".yd-flow-chart__node--selected",
    why: "选中态（isSelected），节点本身不接收键盘焦点；焦点由画布容器承担",
  },
  {
    file: "src/components/navigation/dropdown/dropdown.css",
    selector: ".yd-dropdown__menu",
    why: "弹层容器不可聚焦（items 是 tabindex=-1 的 roving 模式），焦点环在 .yd-dropdown 触发器上",
    expectInFile: /\.yd-dropdown:focus-visible\s*\{/,
  },
  {
    file: "src/components/data-display/flow-chart/components/flow-toolbar.css",
    selector: ".yd-flow-chart__toolbar-search-input",
    why: "焦点态画在外层 .yd-flow-chart__toolbar-search--expanded:focus-within 上",
    expectInFile: /\.yd-flow-chart__toolbar-search--expanded:focus-within\s*\{/,
  },
];

const exemptKey = (file, selector) => `${file}::${selector}`;
const EXEMPT_KEYS = new Set(EXEMPT.map((e) => exemptKey(e.file, e.selector)));

/** 收集全库的 (含 outline:none 的规则, 同源 focus 选择器基础集) */
function collect() {
  const gaps = [];
  let killerCount = 0;
  let compensated = 0;

  for (const file of walk(SRC)) {
    if (!file.endsWith(".css") && !file.endsWith(".vue")) continue;
    let css;
    try {
      css = styleText(file);
    } catch {
      continue;
    }
    if (!css.trim() || !/outline:\s*(none|0)\b/.test(css)) continue;

    const relFile = relative(ROOT, file).replace(/\\/g, "/");

    const all = rules(css);
    const killers = all.filter((r) => /outline:\s*(none|0)\b/.test(r.body));
    if (!killers.length) continue;

    const focusBases = all
      .filter((r) => isFocus(r.selector))
      .flatMap((r) => r.selector.split(",").map((s) => stripPseudo(s)))
      .filter(Boolean);

    for (const k of killers) {
      killerCount++;
      const sels = k.selector
        .split(",")
        .map((s) => stripPseudo(s))
        .filter(Boolean);
      // 三种合法关系：
      //   ① 同一选择器      .yd-tree ↔ .yd-tree:focus-visible
      //   ② 父容器补偿      .yd-input-wrapper--outlined:hover ↔ .yd-input:focus-within
      //                     （focus 规则的选择器在 S 之「后」，或 S 是其末段）
      //   ③ 带 wrapper 前缀 .yd-tree-select--outlined .yd-tree-select__input:focus
      //                     （S 是 focus 选择器的尾段）
      const ok = sels.some((s) =>
        focusBases.some(
          (fb) =>
            fb === s || fb.startsWith(s + " ") || fb.endsWith(" " + s) || s.endsWith(" " + fb),
        ),
      );
      if (ok) compensated++;
      else if (!EXEMPT_KEYS.has(exemptKey(relFile, k.selector)))
        gaps.push({ file: relFile, selector: k.selector });
    }
  }
  return { gaps, killerCount, compensated };
}

describe("焦点可见性：outline: none 必须有 :focus-visible 替代", () => {
  const { gaps, killerCount, compensated } = collect();

  test("扫描规模下限（防止读取逻辑坏掉后后续断言空跑）", () => {
    // 2026-11-25 实测：39 条 outline:none 规则，分布于 30 个样式源
    expect(killerCount).toBeGreaterThanOrEqual(35);
    expect(compensated).toBeGreaterThanOrEqual(25);
  });

  test("每一处 outline: none 都有同源焦点补偿", () => {
    expect(gaps.map((g) => `${g.file}: ${g.selector}`)).toEqual([]);
  });

  test("本轮修复的 6 处各有独立的 :focus-visible 规则", () => {
    const cases = [
      ["src/components/data-display/tree/tree.css", /\.yd-tree:focus-visible\s*\{/],
      ["src/components/navigation/dropdown/dropdown.css", /\.yd-dropdown:focus-visible\s*\{/],
      [
        "src/components/data-display/artifact/artifact.css",
        /\.yd-artifact__editor:focus-visible\s*\{/,
      ],
      ["src/components/base/markdown/markdown.css", /\.yd-markdown__textarea:focus-visible\s*\{/],
      [
        "src/components/base/markdown/markdown.css",
        /\.yd-markdown__split-editor textarea:focus-visible\s*\{/,
      ],
      [
        "src/components/data-display/flow-chart/components/flow-property-panel.css",
        /\.yd-flow-chart__property-rotation-slider:focus-visible\s*\{/,
      ],
    ];
    for (const [file, re] of cases) {
      const css = readFileSync(join(ROOT, file), "utf8");
      expect(css, `${file} 缺少 ${re}`).toMatch(re);
      // 规则体里必须真的把 outline 设回来，而不是又写 none
      const block = css.match(new RegExp(`${re.source.replace(/\\s\*\\{\$/, "")}[^}]*\\}`));
      expect(block?.[0] ?? "", `${file} 的焦点规则未恢复 outline`).toMatch(
        /outline:\s*var\(--yd-focus-ring-width\)|outline:\s*[1-9]/,
      );
    }
  });

  test("豁免项引用的补偿规则必须真实存在（防止豁免变成永久免检）", () => {
    const withExpect = EXEMPT.filter((e) => e.expectInFile);
    // 每条豁免都应当能指出补偿在哪；flow-node--selected 属「无补偿但合法」，单列
    expect(withExpect.length).toBeGreaterThanOrEqual(7);
    for (const e of withExpect) {
      const css = readFileSync(join(ROOT, e.file), "utf8");
      expect(css, `${e.file} 的豁免理由已失效：${e.why}`).toMatch(e.expectInFile);
    }
  });

  test("构建产物 style.css 同步带上这 6 条规则", () => {
    let dist;
    try {
      dist = readFileSync(join(ROOT, "dist", "style.css"), "utf8");
    } catch {
      return; // 未构建时跳过（构建后由门禁链保证）
    }
    if (!dist.trim()) return;
    const sels = [
      ".yd-tree:focus-visible",
      ".yd-dropdown:focus-visible",
      ".yd-artifact__editor:focus-visible",
      ".yd-markdown__textarea:focus-visible",
      ".yd-markdown__split-editor textarea:focus-visible",
      ".yd-flow-chart__property-rotation-slider:focus-visible",
    ];
    for (const sel of sels) expect(dist, `dist/style.css 缺少 ${sel}`).toContain(sel);
  });
});
