/**
 * YdAgentWorkflow —— `defaultExpanded` 的生效时机。
 *
 * 既有实现写在 setup 顶层的 `if (props.defaultExpanded)`，只在挂载那一刻遍历
 * `steps`。而工作流的步骤是**流式到达**的：挂载时 `steps` 是 `[]`，请求/SSE
 * 回来后才有内容 —— 一次性初始化遍历空数组即结束，表现为「声明了 defaultExpanded
 * 却全部折叠」，且没有任何报错。
 *
 * 判据与 `YdTree` / `YdTable` 的 `defaultExpandAll` 一致：**数据首次非空时生效一次**。
 * 折叠态的可见标志是 `.yd-agent-workflow__step-summary`（折叠才渲染摘要），
 * 展开态渲染 `.yd-agent-workflow__step-description`。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdAgentWorkflow from "../src/components/base/agent-workflow/agent-workflow.vue";

const STEPS = [
  { id: "s1", title: "Step 1", status: "success", summary: "sum1", description: "desc1" },
  { id: "s2", title: "Step 2", status: "warning", summary: "sum2", description: "desc2" },
];

function mountWorkflow(data: unknown[], defaultExpanded: boolean) {
  return mount(YdAgentWorkflow, {
    props: { steps: data as never, defaultExpanded },
  });
}

const summaries = (w: ReturnType<typeof mountWorkflow>) =>
  w.findAll(".yd-agent-workflow__step-summary").length;
const descriptions = (w: ReturnType<typeof mountWorkflow>) =>
  w.findAll(".yd-agent-workflow__step-description").length;

describe("YdAgentWorkflow — defaultExpanded 生效时机", () => {
  test("同步步骤：挂载即全部展开", () => {
    const w = mountWorkflow(STEPS, true);
    expect(summaries(w)).toBe(0);
    expect(descriptions(w)).toBe(2);
    w.unmount();
  });

  test("异步步骤：数据到达后才展开，而不是静默全部折叠", async () => {
    const w = mountWorkflow([], true);
    await nextTick();
    expect(summaries(w)).toBe(0);
    expect(descriptions(w)).toBe(0);

    await w.setProps({ steps: STEPS });
    await nextTick();
    expect(summaries(w)).toBe(0);
    expect(descriptions(w)).toBe(2);
    w.unmount();
  });

  test("负对照：defaultExpanded 为 false 时，异步数据到达也保持折叠", async () => {
    const w = mountWorkflow([], false);
    await nextTick();
    await w.setProps({ steps: STEPS });
    await nextTick();
    expect(summaries(w)).toBe(2);
    expect(descriptions(w)).toBe(0);
    w.unmount();
  });

  test("负对照：用户手动折叠后，后续步骤更新不会被重新展开", async () => {
    const w = mountWorkflow(STEPS, true);
    await nextTick();
    expect(descriptions(w)).toBe(2);

    // 点第一步的头部折叠它
    await w.find(".yd-agent-workflow__step-header").trigger("click");
    await nextTick();
    expect(summaries(w)).toBe(1);

    // 结构相同的新数组（模拟一次步骤刷新）
    await w.setProps({ steps: structuredClone(STEPS) });
    await nextTick();
    expect(summaries(w)).toBe(1);
    w.unmount();
  });
});
