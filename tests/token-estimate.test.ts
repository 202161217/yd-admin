/**
 * R19 — token 估算纯函数表征测试
 *
 * `estimateTokens` / `resolveTokenCount` 是「拿不到真实用量时」的唯一兜底来源，
 * 且它的输出会**直接显示给用户**（`YdTokenCounter`）。所以两件事必须钉死：
 *
 * 1. 边界：空串 / 纯拉丁 / 纯 CJK / 混排 / 标点 / emoji / 代理对；
 * 2. 优先级与「合法值不得被当成缺省」：`count: 0`、`tokenizer` 抛错回退后
 *    `estimated` 必须仍为 `true`（否则界面会漏掉「≈」标记，把估算值伪装成精确值）。
 */
import { describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdTokenCounter from "../src/components/base/token-counter/token-counter.vue";
import {
  TOKEN_LATIN_CHARS_PER_TOKEN,
  TOKEN_OTHER_PER_CHAR,
  estimateTokens,
  resolveTokenCount,
} from "../src/utils/token-estimate";
import { contextUsagePercent, resolveContextWindow } from "../src/utils/context-window";

describe("estimateTokens — 边界", () => {
  test("常量本身即契约（改比例必须同时改文档与测试）", () => {
    expect(TOKEN_LATIN_CHARS_PER_TOKEN).toBe(4);
    expect(TOKEN_OTHER_PER_CHAR).toBe(1);
  });

  test("空串 / 空值 ⇒ 0", () => {
    expect(estimateTokens("")).toBe(0);
  });

  test("纯拉丁按 4 字符 1 token 上取整", () => {
    expect(estimateTokens("a")).toBe(1);
    expect(estimateTokens("abcd")).toBe(1);
    expect(estimateTokens("abcde")).toBe(2);
    expect(estimateTokens("abcdefgh")).toBe(2);
  });

  test("纯 CJK 按 1 字 1 token（不走拉丁比例）", () => {
    expect(estimateTokens("你")).toBe(1);
    expect(estimateTokens("你好世界")).toBe(4);
  });

  test("拉丁 + CJK 混排：两段各自计算后相加", () => {
    // "你好," = 3 个「其它」（CJK ×2 + ASCII 逗号），" world" = 6 个拉丁 ⇒ ceil(6/4) = 2
    expect(estimateTokens("你好, world")).toBe(5);
  });

  test("空白算拉丁系（`\\s` 在 LATIN_LIKE_CHAR 内）", () => {
    expect(estimateTokens("    ")).toBe(1);
    expect(estimateTokens("        ")).toBe(2);
  });

  test("CJK 标点算「其它」字符（1 字 1 token）", () => {
    expect(estimateTokens("，。！？")).toBe(4);
  });

  test("emoji 与扩展汉字按码点算一个字符，而不是 UTF-16 的两个", () => {
    // 👍 U+1F44D 是代理对：`text.length === 2`，`for...of` 只迭代一次
    expect("👍".length).toBe(2);
    expect(estimateTokens("👍")).toBe(1);
    // 𠮷 U+20BB7（CJK 扩展 B）同样是代理对
    expect("𠮷".length).toBe(2);
    expect(estimateTokens("𠮷")).toBe(1);
    // 混合：2 个 emoji + 4 个拉丁字符 ⇒ 2 + 1 = 3
    expect(estimateTokens("👍🎉abcd")).toBe(3);
  });

  test("希腊 / 西里尔 / 拉丁扩展算拉丁系（BPE 合并率与英文同量级）", () => {
    expect(estimateTokens("αβγδ")).toBe(1);
    expect(estimateTokens("Привет")).toBe(2);
    expect(estimateTokens("café")).toBe(1);
  });

  test("单调不减：文本变长估算只增不减", () => {
    const samples = ["a", "ab", "abcd", "abcdefgh", "你好", "你好世界", "你好世界，再见"];
    let previous = -1;
    for (const sample of samples) {
      const value = estimateTokens(sample);
      expect(value, `text=${sample}`).toBeGreaterThanOrEqual(previous);
      previous = value;
    }
  });
});

describe("resolveTokenCount — 优先级", () => {
  test("count 最高优先级，且不做估算标记", () => {
    const tokenizer = vi.fn(() => 999);
    expect(resolveTokenCount({ count: 42, text: "你好世界", tokenizer })).toEqual({
      value: 42,
      estimated: false,
    });
    // 有 count 就不该白跑分词器
    expect(tokenizer).not.toHaveBeenCalled();
  });

  test("⚠️ count: 0 是合法值，不得掉进估算分支", () => {
    // 若实现里写成 `if (count)`，这里会得到 estimateTokens("你好世界") === 4
    expect(resolveTokenCount({ count: 0, text: "你好世界" })).toEqual({
      value: 0,
      estimated: false,
    });
  });

  test("count 取整、负数夹到 0，非有限值视为未提供", () => {
    expect(resolveTokenCount({ count: 42.4 }).value).toBe(42);
    expect(resolveTokenCount({ count: 42.6 }).value).toBe(43);
    expect(resolveTokenCount({ count: -5 }).value).toBe(0);
    expect(resolveTokenCount({ count: Number.NaN, text: "abcd" })).toEqual({
      value: 1,
      estimated: true,
    });
    expect(resolveTokenCount({ count: Number.POSITIVE_INFINITY, text: "abcd" })).toEqual({
      value: 1,
      estimated: true,
    });
  });

  test("无 count 时用 tokenizer，同样不算估算", () => {
    expect(resolveTokenCount({ text: "你好世界", tokenizer: () => 7 })).toEqual({
      value: 7,
      estimated: false,
    });
    expect(resolveTokenCount({ text: "你好世界", tokenizer: () => 7.6 }).value).toBe(8);
  });

  test("tokenizer 抛错 ⇒ 回退启发式，但 estimated 仍为 true（界面必须带 ≈）", () => {
    const result = resolveTokenCount({
      text: "你好世界",
      tokenizer: () => {
        throw new Error("model vocab not loaded");
      },
    });
    expect(result).toEqual({ value: 4, estimated: true });
  });

  test("tokenizer 返回非法值（NaN / 负数）同样回退到启发式", () => {
    for (const bad of [Number.NaN, Number.NEGATIVE_INFINITY, -1]) {
      expect(resolveTokenCount({ text: "你好世界", tokenizer: () => bad })).toEqual({
        value: 4,
        estimated: true,
      });
    }
  });

  test("无 count 无 text ⇒ 0，且不标记估算（没有值就没有误差）", () => {
    expect(resolveTokenCount({})).toEqual({ value: 0, estimated: false });
    expect(resolveTokenCount({ text: "" })).toEqual({ value: 0, estimated: false });
  });

  test("空文本不调用 tokenizer（避免把空串喂给真分词器）", () => {
    const tokenizer = vi.fn(() => 1);
    expect(resolveTokenCount({ text: "", tokenizer })).toEqual({ value: 0, estimated: false });
    expect(tokenizer).not.toHaveBeenCalled();
  });

  test("纯文本走内置启发式并标记 estimated", () => {
    expect(resolveTokenCount({ text: "你好世界" })).toEqual({ value: 4, estimated: true });
    expect(resolveTokenCount({ text: "abcdefgh" })).toEqual({ value: 2, estimated: true });
  });
});

describe("YdTokenCounter — 估算标记接线（R19）", () => {
  test("给 count 时不出现 ≈，也不出现估算说明", () => {
    const wrapper = mount(YdTokenCounter, { props: { count: 1234 } });
    expect(wrapper.find(".yd-token-counter__approx").exists()).toBe(false);
    expect(wrapper.find(".yd-token-counter__sr-only").exists()).toBe(false);
    expect(wrapper.find(".yd-token-counter__value").attributes("title")).toBeUndefined();
    wrapper.unmount();
  });

  test("只给 text 时渲染 ≈ + 读屏说明 + title", () => {
    const wrapper = mount(YdTokenCounter, { props: { text: "你好世界" } });
    expect(wrapper.find(".yd-token-counter__approx").text()).toBe("≈");
    expect(wrapper.text()).toContain("4");

    const srOnly = wrapper.find(".yd-token-counter__sr-only");
    expect(srOnly.exists()).toBe(true);
    // 不能是未命中的 i18n 键名
    expect(srOnly.text().length).toBeGreaterThan(0);
    expect(srOnly.text()).not.toContain("tokenCounter.");

    const title = wrapper.find(".yd-token-counter__value").attributes("title");
    expect(title).toBe(srOnly.text());
    wrapper.unmount();
  });

  test("count 与 text 同时给 ⇒ 以 count 为准，且不出现 ≈", () => {
    const wrapper = mount(YdTokenCounter, { props: { count: 10, text: "你好世界" } });
    expect(wrapper.text()).toContain("10");
    expect(wrapper.find(".yd-token-counter__approx").exists()).toBe(false);
    wrapper.unmount();
  });

  test("⚠️ count: 0 ⇒ 展示 0 而不是估算出来的文本长度", () => {
    const wrapper = mount(YdTokenCounter, { props: { count: 0, text: "你好世界" } });
    expect(wrapper.find(".yd-token-counter__value").text()).toBe("0");
    expect(wrapper.find(".yd-token-counter__approx").exists()).toBe(false);
    wrapper.unmount();
  });

  test("tokenizer 生效时不带 ≈；抛错时带回 ≈（同一组件的两种终态）", () => {
    const ok = mount(YdTokenCounter, { props: { text: "你好世界", tokenizer: () => 12345 } });
    expect(ok.text()).toContain("12.3k");
    expect(ok.find(".yd-token-counter__approx").exists()).toBe(false);
    ok.unmount();

    const broken = mount(YdTokenCounter, {
      props: {
        text: "你好世界",
        tokenizer: () => {
          throw new Error("boom");
        },
      },
    });
    expect(broken.find(".yd-token-counter__approx").exists()).toBe(true);
    expect(broken.text()).toContain("4");
    broken.unmount();
  });

  test("估算值同样参与上下文占用条（不是两套数）", () => {
    const wrapper = mount(YdTokenCounter, { props: { text: "你好世界", contextLength: 128 } });
    const bar = wrapper.find(".yd-token-counter__usage");
    expect(bar.exists()).toBe(true);

    // 条宽必须由「估算出的 count」算出，而不是从 text 另算一遍
    const expected = contextUsagePercent(estimateTokens("你好世界"), resolveContextWindow(128));
    expect(bar.find(".yd-token-counter__usage-fill").attributes("style")).toContain(
      `width: ${expected}%`,
    );
    // 4 / 128000 ⇒ 0.003% ⇒ aria-valuenow 取一位小数后为 0（不显示成 0.003）
    expect(bar.attributes("aria-valuenow")).toBe("0");
    wrapper.unmount();
  });
});
