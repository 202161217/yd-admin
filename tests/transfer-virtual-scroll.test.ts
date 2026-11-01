/**
 * transfer 虚拟滚动的**真实生效**验证。
 *
 * 为什么单独写：happy-dom 不做布局，`clientHeight` 恒为 0，此时 useVirtualList
 * 退化为全量渲染（宁多勿缺）。所以「挂载后数 DOM 节点」验证不到虚拟化 ——
 * 必须在测试里给容器注入真实尺寸，否则这个改动等于没被覆盖。
 *
 * 断言的是**用户可感知的规模差异**：5000 条数据下，渲染出的 option 节点数
 * 应是「视口行数 + overscan」量级（几十个），而不是 5000。
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdTransfer from "../src/components/base/transfer/transfer.vue";

function makeData(n: number) {
  return Array.from({ length: n }, (_, i) => ({ label: `Option ${i}`, value: `v${i}` }));
}

/**
 * 给面板容器注入可读的 clientHeight / scrollTop（happy-dom 无布局）。
 * 返回恢复函数。
 */
function stubPanelLayout(wrapper: ReturnType<typeof mount>, clientHeight = 320) {
  const bodies = wrapper.findAll(".yd-transfer__panel-body");
  const restores: Array<() => void> = [];
  for (const body of bodies) {
    const el = body.element as HTMLElement;
    Object.defineProperty(el, "clientHeight", { value: clientHeight, configurable: true });
    Object.defineProperty(el, "scrollTop", { value: 0, writable: true, configurable: true });
    restores.push(() => {
      // @ts-expect-error 清理测试注入
      delete el.clientHeight;
      // @ts-expect-error 清理测试注入
      delete el.scrollTop;
    });
  }
  return () => restores.forEach((r) => r());
}

describe("transfer 虚拟滚动", () => {
  test("大数据集只渲染视口内条目，而非全量", async () => {
    const wrapper = mount(YdTransfer, {
      props: { data: makeData(5000), modelValue: [] },
      attachTo: document.body,
    });
    const restore = stubPanelLayout(wrapper, 320); // 320 / 32 = 10 行可见
    // 触发一次重算（容器 ref 在挂载后才赋值）
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();

    const rendered = wrapper.findAll('[role="option"]');
    // 双栏各渲染 ~10+8 项；若虚拟化失效则是 10000 项
    expect(rendered.length).toBeGreaterThan(0);
    expect(rendered.length).toBeLessThan(100);

    restore();
    wrapper.unmount();
  });

  test("撑开的总高度 = 条目数 × 行高（滚动条范围正确）", async () => {
    const wrapper = mount(YdTransfer, {
      props: { data: makeData(100), modelValue: [] },
      attachTo: document.body,
    });
    const restore = stubPanelLayout(wrapper, 320);
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();

    const spacer = wrapper.find(".yd-transfer__virtual-spacer");
    expect(spacer.exists(), "虚拟滚动占位层应存在").toBe(true);
    // source 面板有 100 条 × 32px = 3200px
    expect(spacer.attributes("style")).toContain("3200px");

    restore();
    wrapper.unmount();
  });

  test("小数据集（无布局时）仍能正常渲染与选中", async () => {
    // happy-dom 下 clientHeight=0 → 退化为全量渲染，功能不受影响
    const wrapper = mount(YdTransfer, {
      props: { data: makeData(5), modelValue: [] },
      attachTo: document.body,
    });
    await wrapper.vm.$nextTick();

    const options = wrapper.findAll('[role="option"]');
    // 双栏：source 5 项（target 为空）
    expect(options.length).toBe(5);

    await options[0]!.trigger("click");
    // 点击只「选中」，不移动 —— 契约是 emit select-change（移动才 emit update:modelValue）
    expect(wrapper.emitted("select-change")).toBeTruthy();

    wrapper.unmount();
  });
});
