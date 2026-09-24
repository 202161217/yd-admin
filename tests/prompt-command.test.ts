import { describe, test, expect } from "vite-plus/test";
import {
  matchPromptCommands,
  type PromptCommand,
} from "../src/components/base/prompt-input/prompt-command";

const commands: PromptCommand[] = [
  { key: "summarize", label: "总结对话", description: "Summarize the conversation" },
  { key: "translate", label: "翻译文本", description: "Translate text" },
  { key: "extract", label: "提取要点", description: "Extract key points" },
];

describe("matchPromptCommands", () => {
  test("bare trigger returns all commands", () => {
    const r = matchPromptCommands("/", 1, commands);
    expect(r?.commands.map((c) => c.key)).toEqual(["summarize", "translate", "extract"]);
  });

  test("key prefix match is case-insensitive", () => {
    const r = matchPromptCommands("/SUM", 4, commands);
    expect(r?.commands.map((c) => c.key)).toEqual(["summarize"]);
  });

  test("label match", () => {
    const r = matchPromptCommands("/翻译", 3, commands);
    expect(r?.commands.map((c) => c.key)).toEqual(["translate"]);
  });

  test("non-trigger input returns null", () => {
    expect(matchPromptCommands("hello", 5, commands)).toBeNull();
  });

  test("caret boundaries respected", () => {
    expect(matchPromptCommands("/su", 0, commands)).toBeNull();
    expect(matchPromptCommands("word /su", 8, commands)?.start).toBe(5);
  });
});
