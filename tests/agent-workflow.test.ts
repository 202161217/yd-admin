/**
 * YdAgentWorkflow 测试 — 步骤渲染、折叠展开、running 自动展开、嵌套与元信息。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdAgentWorkflow from "../src/components/base/agent-workflow/agent-workflow.vue";
import type { WorkflowStep } from "../src/components/base/agent-workflow/types";

const steps: WorkflowStep[] = [
  {
    id: "plan",
    title: "规划",
    description: "拆解任务",
    status: "success",
    duration: 2500,
    tokens: 1500,
  },
  { id: "act", title: "执行", status: "running" },
];

describe("YdAgentWorkflow — rendering", () => {
  test("renders step titles and status classes", () => {
    const wrapper = mount(YdAgentWorkflow, { props: { steps } });
    expect(wrapper.text()).toContain("规划");
    expect(wrapper.text()).toContain("执行");
    expect(wrapper.find(".yd-agent-workflow__step--success").exists()).toBe(true);
    expect(wrapper.find(".yd-agent-workflow__step--running").exists()).toBe(true);
  });

  test("falls back to localized Step N title", () => {
    const wrapper = mount(YdAgentWorkflow, {
      props: { steps: [{ status: "pending" }] },
    });
    // 缺省标题使用国际化文案（zh-CN 下为「步骤 1」，en-US 下为「Step 1」）
    expect(wrapper.text()).toMatch(/步骤 1|Step 1/);
  });

  test("renders description and formatted duration/tokens", () => {
    const wrapper = mount(YdAgentWorkflow, { props: { steps: [steps[0]] } });
    expect(wrapper.text()).toContain("拆解任务");
    expect(wrapper.text()).toContain("2.5s");
    expect(wrapper.text()).toContain("1.5k tokens");
  });
});

describe("YdAgentWorkflow — collapsible", () => {
  test("collapses steps by default", () => {
    const wrapper = mount(YdAgentWorkflow, { props: { steps: [steps[0]] } });
    expect(wrapper.find(".yd-agent-workflow__step-body").exists()).toBe(false);
  });

  test("toggles body on header click", async () => {
    const wrapper = mount(YdAgentWorkflow, { props: { steps: [steps[0]] } });
    await wrapper.find(".yd-agent-workflow__step-header").trigger("click");
    expect(wrapper.find(".yd-agent-workflow__step-body").exists()).toBe(true);
    await wrapper.find(".yd-agent-workflow__step-header").trigger("click");
    expect(wrapper.find(".yd-agent-workflow__step-body").exists()).toBe(false);
  });

  test("auto-expands running steps", () => {
    const wrapper = mount(YdAgentWorkflow, { props: { steps } });
    const runningStep = wrapper.find(".yd-agent-workflow__step--running");
    expect(runningStep.find(".yd-agent-workflow__step-body").exists()).toBe(true);
  });

  test("non-collapsible keeps bodies always visible", () => {
    const wrapper = mount(YdAgentWorkflow, {
      props: { steps: [steps[0]], collapsible: false },
    });
    expect(wrapper.find(".yd-agent-workflow__step-body").exists()).toBe(true);
  });

  test("expandAll and collapseAll exposed methods", async () => {
    const wrapper = mount(YdAgentWorkflow, { props: { steps } });
    const vm = wrapper.vm as unknown as {
      expandAll: () => void;
      collapseAll: () => void;
    };
    vm.expandAll();
    await wrapper.vm.$nextTick();
    expect(wrapper.findAll(".yd-agent-workflow__step-body").length).toBe(2);
    vm.collapseAll();
    await wrapper.vm.$nextTick();
    expect(wrapper.findAll(".yd-agent-workflow__step-body").length).toBe(0);
  });
});

describe("YdAgentWorkflow — content", () => {
  test("renders input/output JSON when expanded", async () => {
    const step: WorkflowStep = {
      id: "tool",
      title: "调用工具",
      status: "success",
      input: { query: "天气" },
      output: { result: "晴" },
    };
    const wrapper = mount(YdAgentWorkflow, { props: { steps: [step] } });
    await wrapper.find(".yd-agent-workflow__step-header").trigger("click");
    expect(wrapper.text()).toContain('"query"');
    expect(wrapper.text()).toContain('"result"');
  });

  test("renders step error message", async () => {
    const step: WorkflowStep = { id: "err", title: "失败", status: "error", error: "超时" };
    const wrapper = mount(YdAgentWorkflow, { props: { steps: [step] } });
    await wrapper.find(".yd-agent-workflow__step-header").trigger("click");
    expect(wrapper.find(".yd-agent-workflow__step-error").text()).toContain("超时");
  });

  test("renders nested children recursively", async () => {
    const step: WorkflowStep = {
      id: "parent",
      title: "父步骤",
      status: "success",
      children: [{ id: "child", title: "子步骤", status: "success" }],
    };
    const wrapper = mount(YdAgentWorkflow, { props: { steps: [step] } });
    await wrapper.find(".yd-agent-workflow__step-header").trigger("click");
    const nested = wrapper.find(".yd-agent-workflow__step-children .yd-agent-workflow");
    expect(nested.exists()).toBe(true);
    expect(nested.text()).toContain("子步骤");
  });
});

describe("YdAgentWorkflow — overview bar", () => {
  test("shows progress overview when enabled", () => {
    const wrapper = mount(YdAgentWorkflow, { props: { steps } });
    expect(wrapper.find(".yd-agent-workflow__overview").exists()).toBe(true);
    expect(wrapper.find(".yd-agent-workflow__progress-bar").exists()).toBe(true);
  });

  test("hides overview when showOverview is false", () => {
    const wrapper = mount(YdAgentWorkflow, { props: { steps, showOverview: false } });
    expect(wrapper.find(".yd-agent-workflow__overview").exists()).toBe(false);
  });

  test("overview reflects running state", () => {
    const wrapper = mount(YdAgentWorkflow, { props: { steps } });
    expect(wrapper.find(".yd-agent-workflow__overview-status--running").exists()).toBe(true);
  });
});

describe("YdAgentWorkflow — parallel mode & summary", () => {
  test("renders parallel tag for parallel steps", () => {
    const parallelSteps: WorkflowStep[] = [
      { id: "p1", title: "并行A", status: "success", mode: "parallel" },
      { id: "p2", title: "并行B", status: "success", mode: "parallel" },
    ];
    const wrapper = mount(YdAgentWorkflow, { props: { steps: parallelSteps } });
    expect(wrapper.findAll(".yd-agent-workflow__step--parallel").length).toBe(2);
    expect(wrapper.find(".yd-agent-workflow__parallel-tag").exists()).toBe(true);
  });

  test("shows summary in collapsed state", () => {
    const step: WorkflowStep = {
      id: "s",
      title: "搜索",
      status: "success",
      summary: "检索到 3 个结果",
    };
    const wrapper = mount(YdAgentWorkflow, { props: { steps: [step] } });
    expect(wrapper.find(".yd-agent-workflow__step-summary").text()).toContain("检索到 3 个结果");
  });

  test("hides summary when compact is true", () => {
    const step: WorkflowStep = { id: "s", title: "搜索", status: "success", compact: true };
    const wrapper = mount(YdAgentWorkflow, { props: { steps: [step] } });
    expect(wrapper.find(".yd-agent-workflow__step-summary").exists()).toBe(false);
  });
});

describe("YdAgentWorkflow — actions", () => {
  test("shows stop button while running and emits stop", async () => {
    const wrapper = mount(YdAgentWorkflow, {
      props: { steps: [{ id: "run", title: "执行", status: "running" }] },
    });
    expect(wrapper.find(".yd-agent-workflow__overview-stop").exists()).toBe(true);
    await wrapper.find(".yd-agent-workflow__overview-stop").trigger("click");
    expect(wrapper.emitted("stop")).toHaveLength(1);
  });

  test("hides stop button when showStop is false", () => {
    const wrapper = mount(YdAgentWorkflow, {
      props: {
        steps: [{ id: "run", title: "执行", status: "running" }],
        showStop: false,
      },
    });
    expect(wrapper.find(".yd-agent-workflow__overview-stop").exists()).toBe(false);
  });

  test("shows retry on error step and emits retry with the step", async () => {
    const step: WorkflowStep = { id: "err", title: "失败", status: "error" };
    const wrapper = mount(YdAgentWorkflow, { props: { steps: [step] } });
    const retry = wrapper.find(".yd-agent-workflow__step-action--retry");
    expect(retry.exists()).toBe(true);
    await retry.trigger("click");
    expect(wrapper.emitted("retry")).toHaveLength(1);
    expect((wrapper.emitted("retry")?.[0]?.[0] as WorkflowStep)?.id).toBe("err");
  });

  test("hides retry when retryable is false", () => {
    const wrapper = mount(YdAgentWorkflow, {
      props: {
        steps: [{ id: "err", title: "失败", status: "error" }],
        retryable: false,
      },
    });
    expect(wrapper.find(".yd-agent-workflow__step-action--retry").exists()).toBe(false);
  });

  test("shows approve and reject for approval step and emits accordingly", async () => {
    const step: WorkflowStep = { id: "ap", title: "审批", status: "approval" };
    const wrapper = mount(YdAgentWorkflow, { props: { steps: [step] } });
    expect(wrapper.find(".yd-agent-workflow__step-action--approve").exists()).toBe(true);
    expect(wrapper.find(".yd-agent-workflow__step-action--reject").exists()).toBe(true);
    await wrapper.find(".yd-agent-workflow__step-action--approve").trigger("click");
    await wrapper.find(".yd-agent-workflow__step-action--reject").trigger("click");
    expect(wrapper.emitted("approve")).toHaveLength(1);
    expect(wrapper.emitted("reject")).toHaveLength(1);
  });
});

describe("YdAgentWorkflow — timeline", () => {
  // R1.2 回归：单步时间线 index/(length-1) 会算出 0/0=NaN，须落在 50%
  test("single step positions at 50% without NaN", () => {
    const wrapper = mount(YdAgentWorkflow, {
      props: {
        steps: [{ id: "only", title: "唯一", status: "success" }],
        showTimeline: true,
      },
    });
    const dot = wrapper.find(".yd-agent-workflow__timeline-step");
    expect(dot.exists()).toBe(true);
    expect(dot.attributes("style")).toContain("left: 50%");
    expect(dot.attributes("style")).not.toContain("NaN");
  });

  test("multi steps spread from 0% to 100%", () => {
    const wrapper = mount(YdAgentWorkflow, {
      props: {
        steps: [
          { id: "s1", title: "一", status: "success" },
          { id: "s2", title: "二", status: "success" },
          { id: "s3", title: "三", status: "running" },
        ],
        showTimeline: true,
      },
    });
    const dots = wrapper.findAll(".yd-agent-workflow__timeline-step");
    expect(dots).toHaveLength(3);
    expect(dots[0]!.attributes("style")).toContain("left: 0%");
    expect(dots[2]!.attributes("style")).toContain("left: 100%");
  });
});
