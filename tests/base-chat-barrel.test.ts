/**
 * base/chat 子路径入口与 base/index.ts 的 AI 族导出面一致性守卫（I3 / W4-2）。
 *
 * 背景：chat.ts 的导出面是 base/index.ts AI 族区段的**逐行镜像**——历史上
 * 手工维护的镜像清单曾漂移（data-display 的 flow-chart 注释即记录了
 * 「手工挑选清单漏掉 registerNode / migrateFlowData」的教训）。本守卫对
 * 两个源文件做静态比对：chat.ts 的每个导出符号必须也出现在 base/index.ts，
 * 且反之（AI 族区段内）——两侧任一漂移即失败。
 */
import { describe, test, expect } from "vite-plus/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const chatSrc = readFileSync(join(process.cwd(), "src/components/base/chat.ts"), "utf8");
const baseSrc = readFileSync(join(process.cwd(), "src/components/base/index.ts"), "utf8");

/** 从源码提取 re-export 符号（default as X / X / type X） */
function exportedNames(src: string): Set<string> {
  const names = new Set<string>();
  for (const m of src.matchAll(/export\s+(?:type\s+)?\{([^}]*)\}/g)) {
    for (const part of m[1]!.split(",")) {
      const name = part
        .trim()
        .replace(/^type\s+/, "")
        .split(/\s+as\s+/)
        .pop()!
        .trim();
      if (name) names.add(name);
    }
  }
  return names;
}

describe("base/chat barrel 一致性", () => {
  test("chat.ts 的每个导出符号都存在于 base/index.ts（镜像不超前）", () => {
    const chat = exportedNames(chatSrc);
    const base = exportedNames(baseSrc);
    const missing = [...chat].filter((n) => !base.has(n));
    expect(missing).toEqual([]);
  });

  test("chat.ts 覆盖 base/index.ts 的全部 Yd* AI 族组件（镜像不滞后）", () => {
    const chat = exportedNames(chatSrc);
    const base = exportedNames(baseSrc);
    // base/index.ts 的 AI 族组件（不含库内共享基件 ai-action-button / ai-feedback-panel）
    const aiComponents = [...base].filter(
      (n) =>
        n.startsWith("Yd") &&
        /Chat|Conversation|Copilot|Prompt|Suggestion|Reasoning|Thought|Tool|Generative|Source|Citation|Markdown|Streaming|Mermaid|File|Folder|Token|Audio|Knowledge|Loader|Stop|Agent|Mention|Model|Voice|Attachment|Feedback/.test(
          n,
        ),
    );
    const missing = aiComponents.filter((n) => !chat.has(n));
    expect(missing).toEqual([]);
  });

  test("库内共享基件不出现在 chat.ts 导出面（与 base/index 决策一致）", () => {
    const chat = exportedNames(chatSrc);
    expect(chat.has("YdAiActionButton")).toBe(false);
    expect(chat.has("YdAiFeedbackPanel")).toBe(false);
  });
});
