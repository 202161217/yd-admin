/**
 * R9 动效基座静态审计 —
 * 1) AI 组件 css 全量具备 prefers-reduced-motion 兜底；
 * 2) transition/animation 声明不得出现裸时长字面量（token 化，var() 回退值除外）；
 * 3) 折叠统一为全局 .yd-expand-*（grid-template-rows 测高方案），四处组件接线；
 * 4) 动效 token 三档体系与 --yd-chat-user-bubble-* 单一来源成立。
 */
import { describe, expect, test } from "vite-plus/test";
import { readFileSync } from "node:fs";

const AI_COMPONENTS = [
  "agent-status-bar",
  "agent-workflow",
  "ai-action-button",
  "ai-feedback-panel",
  "ai-loader",
  "attachment-preview",
  "audio-message",
  "chat-bubble",
  "chat-message",
  "chat-page",
  "chat-welcome",
  "code-block",
  "conversation",
  "conversation-sidebar",
  "copilot",
  "feedback-buttons",
  "generative-ui",
  "inline-citation",
  "knowledge-chip",
  "markdown",
  "mention",
  "mermaid",
  "message-actions",
  "model-selector",
  "prompt-input",
  "reasoning",
  "source-panel",
  "sources",
  "stop-button",
  "streaming-markdown",
  "streaming-text",
  "suggestion",
  "thought-chain",
  "tool-call",
  "token-counter",
  "voice-input",
];

function readCss(name: string): string {
  return readFileSync(`src/components/base/${name}/${name}.css`, "utf8");
}

/**
 * 提取 transition/animation 简写声明（排除 -delay/-duration 与 0.01ms 无障碍兜底值）
 *
 * 注意：必须先把 CSS 折叠成单行再匹配。按行匹配会漏掉**跨行声明**——
 * `transition:\n  background-color 150ms,\n  color 150ms;` 的 `transition:` 行
 * 冒号后为空，`[^;{]+` 匹配不上，于是裸时长 `150ms` 逃过审计
 * （message-actions.css 曾因此漏网，R11-2 修复）。
 */
function motionShorthands(css: string): string[] {
  const flat = css.replace(/\s+/g, " ");
  const out: string[] = [];
  const re = /(?:^|[{;\s])(transition|animation)\s*:\s*([^;{]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(flat)) !== null) {
    if (m[1]) out.push(`${m[1]}: ${m[2] ?? ""}`);
  }
  return out;
}

describe("R9 — AI css prefers-reduced-motion 全覆盖", () => {
  for (const name of AI_COMPONENTS) {
    test(`${name}.css 含 reduced-motion 兜底`, () => {
      expect(readCss(name)).toContain("prefers-reduced-motion");
    });
  }
});

describe("R9 — AI css 动效声明无裸时长", () => {
  const bareDuration = /[0-9](\.[0-9]+)?m?s\b/;
  for (const name of AI_COMPONENTS) {
    test(`${name}.css transition/animation 时长全部 token 化`, () => {
      for (const decl of motionShorthands(readCss(name))) {
        // 去掉 var(...)（含回退值）后不允许残留数字时长字面量
        const withoutVars = decl.replace(/var\([^)]*\)/g, "");
        expect(withoutVars, `${name}: ${decl}`).not.toMatch(bareDuration);
      }
    });
  }
});

describe("R9 — 全局折叠过渡与组件接线", () => {
  const animationCss = readFileSync("src/styles/tokens/animation.css", "utf8");

  test("animation.css 定义 .yd-expand-* grid-template-rows 方案", () => {
    expect(animationCss).toContain(".yd-expand-enter-active");
    expect(animationCss).toContain(".yd-expand-inner");
    expect(animationCss).toContain("grid-template-rows: 0fr");
  });

  test("三档 motion token 齐备", () => {
    for (const token of [
      "--yd-motion-duration-fast",
      "--yd-motion-duration-standard",
      "--yd-motion-duration-emphasis",
      "--yd-motion-duration-spring",
      "--yd-motion-easing-standard",
      "--yd-motion-easing-emphasis",
      "--yd-motion-easing-spring",
    ]) {
      expect(animationCss).toContain(token);
    }
  });

  for (const name of ["reasoning", "tool-call", "sources", "agent-workflow"]) {
    test(`${name}.vue 折叠走 yd-expand 过渡 + 内层包裹`, () => {
      const vue = readFileSync(`src/components/base/${name}/${name}.vue`, "utf8");
      expect(vue).toContain('<Transition name="yd-expand">');
      expect(vue).toContain("yd-expand-inner");
    });
  }
});

describe("R9 — token 单一来源", () => {
  const aiCss = readFileSync("src/styles/tokens/ai.css", "utf8");
  const componentCss = readFileSync("src/styles/tokens/component.css", "utf8");

  test("--yd-chat-user-bubble-* 只在 component.css 定义", () => {
    expect(aiCss).not.toContain("--yd-chat-user-bubble-start:");
    expect(componentCss).toContain("--yd-chat-user-bubble-start:");
    expect(componentCss).toContain("--yd-chat-user-bubble-end:");
  });

  test("--yd-ai-breathing-duration 单一定义", () => {
    const defs = aiCss.match(/^\s*--yd-ai-breathing-duration:/gm) ?? [];
    expect(defs).toHaveLength(1);
  });

  test("循环类动画时长独立 token 化", () => {
    expect(aiCss).toContain("--yd-ai-spin-duration:");
    expect(aiCss).toContain("--yd-ai-blink-duration:");
  });
});
