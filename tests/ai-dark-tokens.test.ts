/**
 * AI 组件族主题 token 防回归守卫（I2 / W2-6）。
 *
 * 背景：file-manager / copilot / chat-page / thought-chain / tool-ui /
 * artifacts-panel 等文件曾遍布浅色 hex 兜底（`var(--yd-color-border, #e5e7eb)`）
 * ——兜底值是亮色主题色，暗色下一旦 token 链断裂就会「露底」。2026-10 I2 批次
 * 已全部清除（对齐 model-selector 的无兜底典范：token 系统由库样式保证）。
 *
 * 守卫规则（对 CSS 源静态检查，剥离注释后）：
 * 1. 禁止 `#hex` 字面量（含 var() 回退位）；
 * 2. 禁止在**颜色类声明**（color / background / border / outline / fill）中
 *    硬编码 `rgb(a)`，var() 回退位除外；
 * 3. box-shadow / text-shadow 中的 rgba 允许——阴影色跨主题恒定（slate 系投影
 *    在亮暗两态都是自然的），不属于「露底」问题。
 *
 * 新增 AI 组件 css 时加入 FILES 列表；确需白名单的行（如 attachment-preview
 * 图片预览浮层的白色 alpha 按钮——恒在暗色 scrim 上，主题无关）在
 * ALLOWED_SUBSTRINGS 登记并写明原因。
 */
import { describe, test, expect } from "vite-plus/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const FILES = [
  "src/components/base/ai-dots-loading.css",
  "src/components/base/ai-feedback-panel/ai-feedback-panel.css",
  "src/components/base/attachment-preview/attachment-preview.css",
  "src/components/base/chat-page/chat-page.css",
  "src/components/base/copilot/copilot.css",
  "src/components/base/file-manager/file-manager.css",
  "src/components/base/generative-ui/tool-ui.css",
  "src/components/base/thought-chain/thought-chain.css",
  "src/components/data-display/artifact/artifact.css",
  "src/components/data-display/artifact/artifacts-panel.css",
];

/** 确需保留的行片段（逐条写明原因；守卫对包含这些片段的行放行） */
const ALLOWED_SUBSTRINGS = [
  // 图片预览浮层的关闭钮/hover：恒在暗色 scrim + 图片之上，白色 alpha 主题无关
  "rgba(255, 255, 255, 0.2)",
  "rgba(255, 255, 255, 0.3)",
];

const COLOR_PROPERTY_RE =
  /^\s*(?:color|background(?:-color)?|border(?:-[a-z]+)?|outline(?:-[a-z]+)?|fill)\s*:[^;]*;/;

function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

describe("AI 组件主题 token 守卫（dark-mode safety）", () => {
  for (const rel of FILES) {
    test(`${rel} 无硬编码主题色`, () => {
      const css = stripComments(readFileSync(join(process.cwd(), rel), "utf8"));
      const offenders: string[] = [];

      for (const line of css.split("\n")) {
        if (ALLOWED_SUBSTRINGS.some((frag) => line.includes(frag))) continue;
        if (/#[0-9a-fA-F]{3,8}\b/.test(line)) {
          offenders.push(`hex: ${line.trim()}`);
          continue;
        }
        if (/rgba?\(/.test(line) && COLOR_PROPERTY_RE.test(line)) {
          // var() 回退位允许（token 缺失时的兜底必须是主题中性值；亮色专用
          // 兜底已被本次清理移除——如有新增强制走 token）
          const withoutVarFallbacks = line.replace(/var\([^;()]*?(?:\([^()]*\)[^;()]*?)?\)/g, "");
          if (/rgba?\(/.test(withoutVarFallbacks)) {
            offenders.push(`rgba: ${line.trim()}`);
          }
        }
      }

      expect(offenders).toEqual([]);
    });
  }

  test("守卫自身有效性：亮色 hex 兜底模式必须被检出（防守卫失效）", () => {
    const fake = "color: var(--yd-color-text, #1f2937);";
    expect(/#[0-9a-fA-F]{3,8}\b/.test(fake)).toBe(true);
    const raw = "background: rgba(15, 23, 42, 0.08);";
    expect(COLOR_PROPERTY_RE.test(raw) && /rgba?\(/.test(raw)).toBe(true);
  });
});
