/**
 * YdAgentStatusBar 测试 — 状态渲染、进度、停止按钮。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdAgentStatusBar from "../src/components/base/agent-status-bar/agent-status-bar.vue";

describe("YdAgentStatusBar", () => {
  test("renders running state with title", () => {
    const wrapper = mount(YdAgentStatusBar, {
      props: { status: "running", title: "分析数据" },
    });
    expect(wrapper.text()).toContain("分析数据");
    expect(wrapper.find(".yd-agent-status-bar__icon--running").exists()).toBe(true);
  });

  test("renders progress bar with normalized width", () => {
    const wrapper = mount(YdAgentStatusBar, {
      props: { status: "running", progress: 40 },
    });
    const bar = wrapper.find(".yd-agent-status-bar__progress-bar");
    expect(bar.exists()).toBe(true);
    expect(bar.attributes("style")).toContain("40%");
  });

  test("clamps progress to 100", () => {
    const wrapper = mount(YdAgentStatusBar, {
      props: { status: "success", progress: 150 },
    });
    expect(wrapper.find(".yd-agent-status-bar__progress-bar").attributes("style")).toContain(
      "100%",
    );
  });

  test("emits stop when running and stop clicked", async () => {
    const wrapper = mount(YdAgentStatusBar, {
      props: { status: "running", showStop: true },
    });
    await wrapper.find(".yd-agent-status-bar__stop").trigger("click");
    expect(wrapper.emitted("stop")).toHaveLength(1);
  });

  test("hides stop button when not running", () => {
    const wrapper = mount(YdAgentStatusBar, {
      props: { status: "success", showStop: true },
    });
    expect(wrapper.find(".yd-agent-status-bar__stop").exists()).toBe(false);
  });
});
