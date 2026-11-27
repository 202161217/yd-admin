import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick, defineComponent, h } from "vue";
import { computePopperPosition } from "../src/composables/popper-position";
import { mirrorPlacement } from "../src/composables/use-direction";
import YdTimePicker from "../src/components/base/time-picker/time-picker.vue";
import YdSplit from "../src/components/layout/split/split.vue";
import YdPopover from "../src/components/feedback/popover/popover.vue";
import YdConfigProvider from "../src/components/config-provider/config-provider.vue";

const rect = { top: 10, left: 10, right: 60, bottom: 40, width: 50, height: 30 };

async function err(
  comp: unknown,
  props: Record<string, unknown>,
  rtl = false,
): Promise<string | null> {
  const errors: string[] = [];
  let sync: string | null = null;
  const host = defineComponent({
    render() {
      const inner = h(comp as never, props as never);
      return rtl ? h(YdConfigProvider, { textDirection: "rtl" }, () => inner) : inner;
    },
  });
  try {
    const wrapper = mount(host, {
      attachTo: document.body,
      global: {
        config: { errorHandler: (e: unknown) => errors.push(String((e as Error)?.message)) },
      },
    });
    // 浮层的触发元素 ref 与 repositionKey 都在挂载后才就绪：只渲染首帧
    // 会走 `triggerRef` 为空的 fallback 分支，定位计算压根不执行（假绿）。
    await nextTick();
    wrapper.html();
    await nextTick();
    wrapper.html();
    wrapper.unmount();
  } catch (e) {
    sync = (e as Error).message;
  }
  document.body.innerHTML = "";
  return sync ?? errors[0] ?? null;
}

describe("round136 regression tests", () => {
  test("time-picker：modelValue 传 null 不崩，合法值仍回填", async () => {
    expect(await err(YdTimePicker, { modelValue: null })).toBeNull();
    const w = mount(YdTimePicker as never, {
      props: { modelValue: "13:45:20" } as never,
      attachTo: document.body,
    });
    await nextTick();
    expect(w.html()).toContain("13");
    w.unmount();
    document.body.innerHTML = "";
  });

  test("split：defaultSplit 传 null 不崩，合法百分比仍生效", async () => {
    expect(await err(YdSplit, { defaultSplit: null })).toBeNull();
    const w = mount(YdSplit as never, {
      props: { defaultSplit: "30%" } as never,
      attachTo: document.body,
    });
    await nextTick();
    // 首块面板宽度直接来自 defaultSplit；归一写过头会把合法百分比也吞掉
    const firstPane = w.find(".yd-split__pane");
    expect(firstPane.attributes("style")).toContain("calc(30%");
    w.unmount();
    document.body.innerHTML = "";
  });

  test("popover：placement 传 null 时浮层可见也不崩（LTR）", async () => {
    expect(await err(YdPopover, { placement: null, content: "c", visible: true })).toBeNull();
  });

  test("popover：placement 传 null 时浮层可见也不崩（RTL）", async () => {
    expect(await err(YdPopover, { placement: null, content: "c", visible: true }, true)).toBeNull();
  });

  test("computePopperPosition：popover 分支对 null 安全", () => {
    expect(() =>
      computePopperPosition({
        rect,
        placement: null as never,
        offset: 8,
        zIndex: 1000,
        variant: "popover",
      }),
    ).not.toThrow();
  });

  test("computePopperPosition：tooltip / popconfirm 分支对 null 安全", () => {
    for (const variant of ["tooltip", "popconfirm"] as const) {
      expect(() =>
        computePopperPosition({ rect, placement: null as never, offset: 8, zIndex: 1000, variant }),
      ).not.toThrow();
    }
  });

  test("mirrorPlacement：RTL 下 null 原样返回", () => {
    expect(mirrorPlacement(null as never, true)).toBeNull();
  });

  test("对照：合法 placement 仍产出正确方位", () => {
    // 气泡在 bottom 侧时箭头挂在气泡的 top 边（POPOVER_ARROW_MAP 的语义）
    const ltr = computePopperPosition({
      rect,
      placement: "bottom-end",
      offset: 8,
      zIndex: 1000,
      variant: "popover",
    });
    expect(ltr.arrowPlacement).toBe("top");
    expect(mirrorPlacement("left-start" as never, true)).toBe("right-end");
    expect(mirrorPlacement("left-start" as never, false)).toBe("left-start");
  });
});
