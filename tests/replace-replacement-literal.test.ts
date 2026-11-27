import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick, ref } from "vue";
import YdStatistic from "../src/components/data-display/statistic/statistic.vue";
import { useMarkdownEditor } from "../src/components/base/markdown/use-markdown-editor";

/**
 * `String.prototype.replace(pattern, replacementString)` 的字符串实参里，
 * `$&`（匹配内容）、`` $` ``（匹配前文）、`$'`（匹配后文）、`$n`（捕获组）、
 * `$$`（字面 `$`）都是**替换模式**，不是字面量。
 *
 * 两处把消费者 / 用户输入直接当替换串用，于是「输入的文本」被解释成指令：
 * - `markdown` 的「全部替换」：替换为 `$&` 时文本**一字不变**（`$&` 展开成原文），
 *   替换为 `$&$&` 时每个匹配被写成两份；
 * - `YdStatistic` 的 `groupSeparator`：传 `$&` 时千分位分隔符整个消失。
 *
 * 修法统一为函数形式 `replace(re, () => text)` —— 函数返回值不参与模式解析。
 */

describe("replace() replacement string must be treated literally", () => {
  describe("useMarkdownEditor.replaceAll", () => {
    function setup(initial: string) {
      const value = ref(initial);
      const textareaRef = ref<HTMLTextAreaElement | null>(null);
      const api = useMarkdownEditor({
        value,
        onUpdate: (v: string) => (value.value = v),
        textareaRef,
      });
      return { value, ...api };
    }

    test("替换为 `$&` 必须写入字面量，而不是回写原文", () => {
      const { value, replaceAll } = setup("aaa bbb aaa");
      replaceAll("aaa", "$&");
      expect(value.value).toBe("$& bbb $&");
    });

    test("替换为 `$&$&` 必须写入字面量，而不是把匹配写两遍", () => {
      const { value, replaceAll } = setup("aaa bbb aaa");
      replaceAll("aaa", "$&$&");
      expect(value.value).toBe("$&$& bbb $&$&");
    });

    test("替换为 `` $` ``（匹配前文）必须写入字面量", () => {
      const { value, replaceAll } = setup("aaa bbb aaa");
      replaceAll("aaa", "$`");
      expect(value.value).toBe("$` bbb $`");
    });

    test("替换为 `$'`（匹配后文）必须写入字面量", () => {
      const { value, replaceAll } = setup("aaa bbb aaa");
      replaceAll("aaa", "$'");
      expect(value.value).toBe("$' bbb $'");
    });

    test("替换为 `$$` 必须写入字面量，而不是折叠成单个 `$`", () => {
      const { value, replaceAll } = setup("x");
      replaceAll("x", "$$");
      expect(value.value).toBe("$$");
    });

    test("对照：不含 `$` 的普通替换仍然按预期工作", () => {
      const { value, replaceAll } = setup("aaa bbb aaa");
      replaceAll("aaa", "ZZZ");
      expect(value.value).toBe("ZZZ bbb ZZZ");
    });
  });

  describe("YdStatistic.groupSeparator", () => {
    async function renderText(props: Record<string, unknown>): Promise<string> {
      const wrapper = mount(YdStatistic, {
        props: { animationDuration: 0, ...props },
      });
      await nextTick();
      await new Promise((resolve) => setTimeout(resolve, 50));
      await nextTick();
      const text = wrapper.text();
      wrapper.unmount();
      return text;
    }

    test("groupSeparator 为 `$&` 时必须渲染成字面量", async () => {
      expect(await renderText({ value: 1234567, groupSeparator: "$&" })).toBe("1$&234$&567");
    });

    test("groupSeparator 为 `$&$&` 时必须渲染成字面量", async () => {
      expect(await renderText({ value: 1234567, groupSeparator: "$&$&" })).toBe("1$&$&234$&$&567");
    });

    test("对照：普通逗号分隔符仍然按三位分组", async () => {
      expect(await renderText({ value: 1234567, groupSeparator: "," })).toBe("1,234,567");
    });

    test("对照：空串分隔符仍然表示「不要分隔」", async () => {
      expect(await renderText({ value: 1234567, groupSeparator: "" })).toBe("1234567");
    });
  });
});
