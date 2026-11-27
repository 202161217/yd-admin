/**
 * 图表配置的运行期更新。
 *
 * `useChart` 的第三个参数曾被 7 个组件以**裸值对象**传入
 * （`{ height: props.height, colors: colors.value }`），在 setup 期求值一次就固化 ——
 * 父组件之后改 prop 不会再进入 composable。实测三处静默失效：
 * `height` 300→500 后 `<svg height>` 与 `viewBox` 仍是 300；`colors` 改色后
 * 填充色不变（tooltip / 标签已经用了响应式的 `colors.value`，同一份配置两套来源）；
 * `showAxis` 置 false 后坐标轴照常渲染。全部无报错。
 *
 * 修法：`useChart` 接受 getter 对象，`opts` 改为 computed；`drawAxis` 的
 * 显隐/位置参数进入轴重绘的 watch 源。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdChartBar from "../src/components/data-display/chart/chart-bar.vue";
import YdChartPie from "../src/components/data-display/chart/chart-pie.vue";
import YdChartLine from "../src/components/data-display/chart/chart-line.vue";
import YdChartDonut from "../src/components/data-display/chart/chart-donut.vue";

const data = [
  { label: "A", value: 10 },
  { label: "B", value: 20 },
];

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
});

async function settle() {
  await nextTick();
  await nextTick();
}

describe("图表配置 — 运行期更新", () => {
  test("height 变更后 svg 的 height 与 viewBox 同步（正对照 + 回归）", async () => {
    wrapper = mount(YdChartBar, { props: { data, height: 300 } as never, attachTo: document.body });
    await settle();
    const svg = wrapper.find("svg");
    expect(svg.attributes("height")).toBe("300");
    expect(svg.attributes("viewBox")).toBe("0 0 600 300");

    await wrapper.setProps({ height: 500 });
    await settle();
    // 修复前：两者都停在 300（容器高度由 svg 撑开，ResizeObserver 不会补触发）
    expect(svg.attributes("height")).toBe("500");
    expect(svg.attributes("viewBox")).toBe("0 0 600 500");
  });

  test("height 的非法值仍回落默认 400（归一化未被绕过）", async () => {
    wrapper = mount(YdChartBar, { props: { data, height: 300 } as never, attachTo: document.body });
    await settle();
    await wrapper.setProps({ height: Number.NaN });
    await settle();
    expect(wrapper.find("svg").attributes("height")).toBe("400");
  });

  test("colors 变更后饼图填充色跟随（同一份配置不进两套来源）", async () => {
    wrapper = mount(YdChartPie, {
      props: { data, colors: ["#ff0000", "#00ff00"] } as never,
      attachTo: document.body,
    });
    await settle();
    const fills = () =>
      wrapper!.findAll(".yd-chart-pie__slice path").map((p) => p.attributes("fill"));
    expect(fills()).toEqual(["#ff0000", "#00ff00"]);

    await wrapper.setProps({ colors: ["#0000ff", "#ffff00"] });
    await settle();
    // 修复前：仍是 ["#ff0000", "#00ff00"]
    expect(fills()).toEqual(["#0000ff", "#ffff00"]);
  });

  test("colors 变更后折线描边跟随", async () => {
    wrapper = mount(YdChartLine, {
      props: {
        series: [{ name: "S1", data: [1, 2] }],
        categories: ["A", "B"],
        colors: ["#112233"],
      } as never,
      attachTo: document.body,
    });
    await settle();
    const strokes = () =>
      wrapper!.findAll(".yd-chart-line__path").map((p) => p.attributes("stroke"));
    expect(strokes()).toContain("#112233");

    await wrapper.setProps({ colors: ["#445566"] });
    await settle();
    expect(strokes()).toContain("#445566");
  });

  test("showAxis 置 false 后坐标轴文本消失，恢复后回来", async () => {
    wrapper = mount(YdChartBar, {
      props: { data, showAxis: true, showLabel: true } as never,
      attachTo: document.body,
    });
    await settle();
    const textCount = () => wrapper!.findAll("text").length;
    const withAxis = textCount();
    expect(withAxis).toBeGreaterThan(0);

    await wrapper.setProps({ showAxis: false });
    await settle();
    // 修复前：drawAxis 不重绘，8 个文本原样留在 DOM 里
    expect(textCount()).toBe(0);

    await wrapper.setProps({ showAxis: true });
    await settle();
    expect(textCount()).toBe(withAxis);
  });

  test("donut 的 height 变更同样生效（同族 7 图之一）", async () => {
    wrapper = mount(YdChartDonut, {
      props: { data, height: 300 } as never,
      attachTo: document.body,
    });
    await settle();
    expect(wrapper.find("svg").attributes("height")).toBe("300");
    await wrapper.setProps({ height: 420 });
    await settle();
    expect(wrapper.find("svg").attributes("height")).toBe("420");
  });
});
