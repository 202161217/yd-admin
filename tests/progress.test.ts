/**
 * YdProgress 组件测试 — 线性/圆形/仪表盘进度、百分比钳制、状态与颜色。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdProgress from "../src/components/data-display/progress/progress.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdProgress", () => {
  test("renders the line type with the clamped percentage", () => {
    const wrapper = mount(YdProgress, { props: { percent: 40, type: "line" } });
    expect(wrapper.find(".yd-progress--line").exists()).toBe(true);
    expect(wrapper.find(".yd-progress__text").text()).toBe("40%");
    expect(wrapper.find(".yd-progress__track").attributes("style")).toContain("width: 40%");
  });

  test("clamps percent below 0 and above 100", () => {
    const under = mount(YdProgress, { props: { percent: -20 } });
    expect(under.find(".yd-progress__track").attributes("style")).toContain("width: 0%");
    const over = mount(YdProgress, { props: { percent: 150 } });
    expect(over.find(".yd-progress__track").attributes("style")).toContain("width: 100%");
  });

  test("hides the info text when showInfo is false", () => {
    const wrapper = mount(YdProgress, { props: { showInfo: false } });
    expect(wrapper.find(".yd-progress__text").exists()).toBe(false);
  });

  test("uses the format slot for custom info", () => {
    const wrapper = mount(YdProgress, {
      props: { percent: 30 },
      slots: { format: "进度 30" },
    });
    expect(wrapper.text()).toContain("进度 30");
  });

  test("applies the status class and success stroke color", () => {
    const wrapper = mount(YdProgress, { props: { percent: 100, status: "success" } });
    expect(wrapper.find(".yd-progress--success").exists()).toBe(true);
    expect(wrapper.find(".yd-progress__track").attributes("style")).toContain(
      "var(--yd-color-success)",
    );
  });

  test("uses a custom strokeColor", () => {
    const wrapper = mount(YdProgress, { props: { percent: 50, strokeColor: "#ff0000" } });
    expect(wrapper.find(".yd-progress__track").attributes("style")).toContain("#ff0000");
  });

  test("renders the circle type with size-based dimensions", () => {
    const wrapper = mount(YdProgress, { props: { percent: 25, type: "circle", size: "mini" } });
    expect(wrapper.find("svg").exists()).toBe(true);
    expect(wrapper.find(".yd-progress").attributes("style")).toContain("width: 60px");
    expect(wrapper.find(".yd-progress__circle-text").text()).toBe("25%");
  });

  test("dashboard type uses a 3/4 dasharray", () => {
    const wrapper = mount(YdProgress, { props: { percent: 50, type: "dashboard" } });
    const track = wrapper.find(".yd-progress__track");
    const dash = track.attributes("stroke-dasharray");
    const circumference = 2 * Math.PI * 42;
    expect(dash).toBe(`${circumference * 0.75} ${circumference * 0.25}`);
    expect(track.attributes("stroke-dashoffset")).toBe(String(circumference - circumference / 2));
  });

  test("uses the default stroke width", () => {
    const wrapper = mount(YdProgress, { props: { percent: 10, type: "circle" } });
    expect(wrapper.find(".yd-progress__track").attributes("stroke-width")).toBe("8");
  });
});
