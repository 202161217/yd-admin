/**
 * 图表 emphasis/select 游标必须随清单引用变化复位。
 *
 * 索引只在它指向的那份清单里有意义：越界值会让全部条目落进 blur（整图变暗、
 * 无一高亮），同长度替换则让同一个下标指向完全不同的数据。两种都不报错。
 */
import { describe, test, expect, beforeEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import ChartPie from "../src/components/data-display/chart/chart-pie.vue";
import ChartDonut from "../src/components/data-display/chart/chart-donut.vue";
import ChartBar from "../src/components/data-display/chart/chart-bar.vue";

const PIE_SLICE = "g.yd-chart-pie__slice";
const PIE_PATH = "g.yd-chart-pie__slice > path";
const DONUT_SLICE = "g.yd-chart-donut__slice";
const DONUT_PATH = "g.yd-chart-donut__slice > path";
const BAR_RECT = "rect.yd-chart-bar__rect";

const DATA_A = [
  { name: "Alpha", value: 10 },
  { name: "Beta", value: 20 },
  { name: "Gamma", value: 30 },
];
const DATA_B = [
  { name: "Delta", value: 40 },
  { name: "Epsilon", value: 50 },
  { name: "Zeta", value: 60 },
];
const DATA_SHORT = [
  { name: "Solo1", value: 10 },
  { name: "Solo2", value: 20 },
];

const tick = (ms = 60) => new Promise((resolve) => setTimeout(resolve, ms));

function opacities(wrapper: ReturnType<typeof mount>, selector: string): (string | undefined)[] {
  return wrapper.findAll(selector).map((el) => el.attributes("opacity"));
}

function styleOpacities(wrapper: ReturnType<typeof mount>, selector: string): string[] {
  return wrapper.findAll(selector).map((el) => (el.element as HTMLElement).style.opacity);
}

beforeEach(() => {
  document.body.innerHTML = "";
});

describe("chart cursor resets with its item list", () => {
  test("pie: replacing data clears the selection instead of moving it", async () => {
    const wrapper = mount(ChartPie, { props: { data: DATA_A }, attachTo: document.body });
    await tick();
    expect(wrapper.findAll(PIE_SLICE)).toHaveLength(3);

    await wrapper.findAll(PIE_SLICE)[1].trigger("click");
    await tick(30);
    // 正对照：选中确实生效，其余变暗
    expect(opacities(wrapper, PIE_PATH)).toEqual(["0.3", "1", "0.3"]);

    await wrapper.setProps({ data: DATA_B });
    await tick();
    expect(opacities(wrapper, PIE_PATH)).toEqual(["1", "1", "1"]);
    wrapper.unmount();
  });

  test("pie: shrinking below the cursor does not dim every slice", async () => {
    const wrapper = mount(ChartPie, { props: { data: DATA_A }, attachTo: document.body });
    await tick();
    expect(wrapper.findAll(PIE_SLICE)).toHaveLength(3);

    await wrapper.findAll(PIE_SLICE)[2].trigger("click");
    await tick(30);
    expect(opacities(wrapper, PIE_PATH)).toEqual(["0.3", "0.3", "1"]);

    await wrapper.setProps({ data: DATA_SHORT });
    await tick();
    expect(opacities(wrapper, PIE_PATH)).toEqual(["1", "1"]);
    wrapper.unmount();
  });

  test("donut: replacing data clears the selection", async () => {
    const wrapper = mount(ChartDonut, { props: { data: DATA_A }, attachTo: document.body });
    await tick();
    expect(wrapper.findAll(DONUT_SLICE)).toHaveLength(3);

    await wrapper.findAll(DONUT_SLICE)[0].trigger("click");
    await tick(30);
    expect(opacities(wrapper, DONUT_PATH)).toEqual(["1", "0.3", "0.3"]);

    await wrapper.setProps({ data: DATA_B });
    await tick();
    expect(opacities(wrapper, DONUT_PATH)).toEqual(["1", "1", "1"]);
    wrapper.unmount();
  });

  test("bar: replacing data clears the selection", async () => {
    const wrapper = mount(ChartBar, {
      props: { categories: ["a", "b", "c"], series: [{ name: "S", data: [10, 20, 30] }] },
      attachTo: document.body,
    });
    await tick();
    expect(wrapper.findAll(BAR_RECT)).toHaveLength(3);

    await wrapper.findAll(BAR_RECT)[1].trigger("click");
    await tick(30);
    expect(styleOpacities(wrapper, BAR_RECT)).toEqual(["0.3", "1", "0.3"]);

    await wrapper.setProps({ series: [{ name: "S2", data: [40, 50, 60] }] });
    await tick();
    expect(styleOpacities(wrapper, BAR_RECT)).toEqual(["1", "1", "1"]);
    wrapper.unmount();
  });
});
