/**
 * 越界 status 的归一（第二百三十七轮）。
 *
 * `ToolCallStatus` / `AiToolCallStatus` 只是编译期约束：`use-chat.ts` 把流式
 * `chunk.status` 原样写回，导入的会话快照也只校验 `id` / `role`，因此运行时
 * 完全可能出现 `"weird"` 这类值。缺陷形态是四处**同时静默**失效：
 * ① `t()` 缺键返回 key 本身 ⇒ `aria-label` / 可见文本直接渲染 `toolCall.weird`；
 * ② 5 个 `v-if` 分支全不命中 ⇒ 一个状态图标都没有（`role="img"` 承诺落空）；
 * ③ 生成 CSS 里不存在的 `--weird` / `is-weird` 修饰类；
 * ④ `approval` 操作区不可达。
 *
 * ⚠️ 断言必须落在「不出现 `toolCall.` 原文」与「命中正确修饰类」上：
 * 只断言「渲染没抛错」在缺陷版上同样成立。
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdToolCall from "../src/components/base/tool-call/tool-call.vue";
import YdToolUi from "../src/components/base/generative-ui/tool-ui.vue";

/** 编译期联合之外的取值：走 `as never` 绕过类型，模拟 JS 消费者 / 后端回填 */
const OUT_OF_RANGE = "weird" as never;

describe("YdToolCall — 越界 status 归一", () => {
  test("aria-label 不泄漏原始语言键，且回落到默认状态的文案", () => {
    const w = mount(YdToolCall, { props: { toolName: "search", status: OUT_OF_RANGE } });
    const label = w.find(".yd-tool-call__status-icon").attributes("aria-label");
    expect(label).toBeTruthy();
    expect(label).not.toContain("toolCall.");
    // 与不传 status 时逐字相同（默认值 success）
    const control = mount(YdToolCall, { props: { toolName: "search" } });
    expect(label).toBe(control.find(".yd-tool-call__status-icon").attributes("aria-label"));
  });

  test("根元素不生成 CSS 里不存在的状态修饰类", () => {
    const w = mount(YdToolCall, { props: { toolName: "search", status: OUT_OF_RANGE } });
    const cls = w.classes();
    expect(cls).not.toContain("yd-tool-call--weird");
    expect(cls).toContain("yd-tool-call--success");
  });

  test("越界值仍然渲染出状态图标（不因分支全落空而整块消失）", () => {
    const w = mount(YdToolCall, { props: { toolName: "search", status: OUT_OF_RANGE } });
    const icon = w.find(".yd-tool-call__status-icon");
    expect(icon.exists()).toBe(true);
    // YdIcon 最终渲染出 svg；分支全不命中时这里是空的
    expect(icon.find("svg").exists()).toBe(true);
  });

  test("approval 操作区只由合法 approval 触发，越界值不可达", async () => {
    const outOfRange = mount(YdToolCall, {
      props: { toolName: "search", status: OUT_OF_RANGE, defaultExpanded: true },
    });
    expect(outOfRange.find(".yd-tool-call__approval-actions").exists()).toBe(false);

    const approval = mount(YdToolCall, {
      props: { toolName: "search", status: "approval", defaultExpanded: true },
    });
    expect(approval.find(".yd-tool-call__approval-actions").exists()).toBe(true);
  });

  test("五个合法状态各自命中对应修饰类（正向对照，锁定修复范围）", () => {
    const cases = ["pending", "running", "success", "error", "approval"] as const;
    for (const status of cases) {
      const w = mount(YdToolCall, { props: { toolName: "search", status } });
      expect(w.classes()).toContain(`yd-tool-call--${status}`);
      expect(w.find(".yd-tool-call__status-icon").find("svg").exists()).toBe(true);
    }
  });
});

describe("YdToolUi — 越界 status 归一", () => {
  test("状态文本不泄漏原始语言键", () => {
    const w = mount(YdToolUi, { props: { call: { name: "search", status: OUT_OF_RANGE } } });
    const text = w.find(".yd-tool-ui__status").text();
    expect(text).not.toContain("toolCall.");
    expect(text).toBeTruthy();
  });

  test("不生成 CSS 里不存在的 is-* 修饰类", () => {
    const w = mount(YdToolUi, { props: { call: { name: "search", status: OUT_OF_RANGE } } });
    const cls = w.find(".yd-tool-ui__status").classes();
    expect(cls).not.toContain("is-weird");
    expect(cls).toContain("is-running");
  });

  test("缺省 status 与越界 status 表现一致（同回落 running）", () => {
    const missing = mount(YdToolUi, { props: { call: { name: "search" } } });
    const bad = mount(YdToolUi, { props: { call: { name: "search", status: OUT_OF_RANGE } } });
    expect(bad.find(".yd-tool-ui__status").text()).toBe(missing.find(".yd-tool-ui__status").text());
    expect(bad.find(".yd-tool-ui__status").classes()).toEqual(
      missing.find(".yd-tool-ui__status").classes(),
    );
  });
});
