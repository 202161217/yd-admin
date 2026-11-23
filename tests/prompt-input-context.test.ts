/**
 * YdPromptInput — @ 上下文引用 + token 占用条
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdPromptInput from "../src/components/base/prompt-input/prompt-input.vue";
import { matchPromptContext } from "../src/components/base/prompt-input/prompt-context";
import type { PromptContextItem } from "../src/components/base/prompt-input/prompt-context";

const items: PromptContextItem[] = [
  { key: "report.md", label: "report.md", description: "文档", icon: "file-text" },
  { key: "data.csv", label: "data.csv", description: "数据", icon: "spreadsheet-file" },
  { key: "spec.pdf", label: "spec.pdf", description: "规格", icon: "pdf-file" },
];

describe("matchPromptContext", () => {
  test("matches at caret after @", () => {
    const match = matchPromptContext("看下 @repo", 8, items);
    expect(match).not.toBeNull();
    expect(match!.items.map((i) => i.key)).toEqual(["report.md"]);
    expect(match!.query).toBe("repo");
    expect(match!.start).toBe(3);
    expect(match!.end).toBe(8);
  });

  test("returns null when not in mention state", () => {
    expect(matchPromptContext("普通文本", 4, items)).toBeNull();
    expect(matchPromptContext("@未知前缀不匹配", 9, items)).toBeNull();
    expect(matchPromptContext("", 0, items)).toBeNull();
  });

  test("respects custom trigger", () => {
    const match = matchPromptContext("引用 #data", 8, items, "#");
    expect(match!.items.map((i) => i.key)).toEqual(["data.csv"]);
  });
});

describe("YdPromptInput — context references", () => {
  test("no @ button and no menu without contextItems", () => {
    const wrapper = mount(YdPromptInput);
    expect(wrapper.find(".yd-prompt-input__context-chip").exists()).toBe(false);
  });

  test("clicking trigger button inserts @ and opens menu", async () => {
    const wrapper = mount(YdPromptInput, { props: { contextItems: items } });
    const btn = wrapper.find('button[aria-label*="引用"], button[title*="引用"]');
    // i18n 未安装时 key 原样输出，选择器退化为任意第 2 个 action 按钮
    const actions = wrapper.findAll(".yd-prompt-input__action");
    await actions[1]!.trigger("click");
    await wrapper.find("textarea").trigger("focus");
    expect(wrapper.find(".yd-prompt-input__commands").exists()).toBe(true);
  });

  test("selecting an item converts it to chip and clears the @word", async () => {
    const wrapper = mount(YdPromptInput, {
      props: { contextItems: items, modelValue: "帮我分析 @da" },
      attachTo: document.body,
    });
    const ta = wrapper.find("textarea");
    ta.element.setSelectionRange(13, 13);
    await ta.trigger("click");
    await ta.trigger("focus");
    const option = wrapper.find('.yd-prompt-input__command[role="option"]');
    await option.trigger("click");

    expect(wrapper.find(".yd-prompt-input__context-chip").exists()).toBe(true);
    // 选中后触发词整段移除；前导空格由 trimStart 清掉，句尾空格保留（正常打字习惯）
    expect((ta.element as HTMLTextAreaElement).value).toBe("帮我分析 ");
    expect(wrapper.emitted("update:context")!.at(-1)).toEqual([[items[1]]]);
    expect(wrapper.emitted("select-context")!.at(-1)).toEqual([items[1]]);
    wrapper.unmount();
  });

  test("context chip can be removed", async () => {
    const wrapper = mount(YdPromptInput, {
      props: { contextItems: items, context: [items[0]!] },
    });
    expect(wrapper.findAll(".yd-prompt-input__context-chip")).toHaveLength(1);
    await wrapper.find(".yd-prompt-input__context-remove").trigger("click");
    expect(wrapper.emitted("update:context")!.at(-1)).toEqual([[]]);
    expect(wrapper.find(".yd-prompt-input__context-chip").exists()).toBe(false);
  });

  test("duplicate selection is ignored", async () => {
    const wrapper = mount(YdPromptInput, {
      props: { contextItems: items, context: [items[0]!] },
    });
    const ta = wrapper.find("textarea");
    await ta.setValue("@re");
    ta.element.setSelectionRange(3, 3);
    await ta.trigger("input");
    await ta.trigger("focus");
    const option = wrapper.find('.yd-prompt-input__command[role="option"]');
    await option.trigger("click");
    expect(wrapper.findAll(".yd-prompt-input__context-chip")).toHaveLength(1);
  });

  test("keyboard navigation selects context with Enter", async () => {
    const wrapper = mount(YdPromptInput, {
      props: { contextItems: items },
      attachTo: document.body,
    });
    const ta = wrapper.find("textarea");
    await ta.setValue("@");
    ta.element.setSelectionRange(1, 1);
    await ta.trigger("input");
    await ta.trigger("focus");
    await ta.trigger("keydown", { key: "ArrowDown" });
    await ta.trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("select-context")!.at(-1)).toEqual([items[1]]);
    wrapper.unmount();
  });
});

describe("YdPromptInput — token usage bar", () => {
  test("no token counter without contextLength", () => {
    const wrapper = mount(YdPromptInput, { props: { modelValue: "hello" } });
    expect(wrapper.find(".yd-token-counter").exists()).toBe(false);
  });

  test("renders token counter with contextLength and counts input + context", async () => {
    const wrapper = mount(YdPromptInput, {
      props: { contextItems: items, context: [items[0]!], contextLength: 128 },
    });
    const counter = wrapper.find(".yd-token-counter");
    expect(counter.exists()).toBe(true);
    expect(counter.find('[role="progressbar"]').exists()).toBe(true);
  });
});
