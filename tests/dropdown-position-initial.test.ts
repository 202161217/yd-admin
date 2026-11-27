/**
 * 浮层首次打开必须被定位（第一百六十四轮）。
 *
 * `useDropdownPosition` 只在 scroll / resize 时重算，**打开时没有初始调用**。
 * 解构了 `style` 却没在自己的 `watch(visible)` 里调 `updatePosition` 的组件，
 * 会得到一个**空 style 对象** —— 面板被 Teleport 到 body 后按文档流排布
 * （`position: static`），既不贴触发器、也逃出视口。
 *
 * 真机实测（全新页面首次打开，未发生任何 scroll）：
 * - `date-picker` / `date-range-picker` / `cascader`：`styleAttrLen=0`、`computed=static`、
 *   `gap=21/93/165`、`leftDelta=-21`；
 * - `select` / `time-picker` / `auto-complete`：内联 `position: fixed`、`gap≈4`。
 * 后三个之所以正常，是因为各自在 `toggleDropdown` / `watch(visible)` 里调了
 * `updatePosition` —— **同族组件的这处不一致就是缺口本身**。
 *
 * ⚠️ `cascader` 此前"看起来正常"是巧合：打开路径里的 `scrollActivePathIntoView`
 * 写了一次 `scrollTop`，触发 scroll 事件顺带算出样式。只选一级（无子级）或
 * 选项全在首屏时不产生滚动，面板就退化为 `position: static`。
 *
 * happy-dom 不做布局，`getBoundingClientRect()` 恒 0 —— 必须显式打桩，否则
 * 断言只能落空。判据取**内联 style 的字面内容**，与真实实现解耦。
 */
import { describe, test, expect, afterEach, vi } from "vite-plus/test";
import { mount, type VueWrapper } from "@vue/test-utils";
import { defineComponent, h, ref } from "vue";
import { nextTick } from "vue";
import { useDropdownPosition } from "../src/composables/use-dropdown-position";
import YdDatePicker from "../src/components/base/date-picker/date-picker.vue";
import YdDateRangePicker from "../src/components/base/date-picker/date-range-picker.vue";
import YdCascader from "../src/components/base/cascader/cascader.vue";
import YdTimePicker from "../src/components/base/time-picker/time-picker.vue";

/** 触发器：200×32 的输入框，位于 (10, 100) */
function stubTrigger(el: Element): void {
  (el as HTMLElement).getBoundingClientRect = () =>
    ({ left: 10, right: 210, top: 100, bottom: 132, width: 200, height: 32 }) as DOMRect;
}

/** 把查询到的第一个元素连同其内部 input 一起打桩 */
function stubAll(root: ParentNode, selector: string): void {
  root.querySelectorAll(selector).forEach(stubTrigger);
}

const originalInnerHeight = window.innerHeight;

function setViewportHeight(height: number): void {
  Object.defineProperty(window, "innerHeight", {
    value: height,
    configurable: true,
    writable: true,
  });
}

let wrapper: VueWrapper | null = null;

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
  document.body.replaceChildren();
  Object.defineProperty(window, "innerHeight", { value: originalInnerHeight, configurable: true });
});

/** 打开后浮层的 inline style 必须是「已定位」的字面量 */
function assertPositioned(el: HTMLElement, label: string): void {
  expect(el.style.position, `${label} 的 inline position`).toBe("fixed");
  expect(el.style.top, `${label} 的 inline top`).toBe("136px");
  expect(el.style.left, `${label} 的 inline left`).toBe("10px");
  expect(el.style.maxHeight, `${label} 的 inline maxHeight`).not.toBe("");
  expect(el.getAttribute("style") ?? "", `${label} 的 style 属性`).not.toBe("");
}

describe("下拉组件首次打开即被定位", () => {
  test("date-picker：点击打开即写入 fixed 定位（此前为空 style）", async () => {
    setViewportHeight(800);
    wrapper = mount(YdDatePicker, { props: { modelValue: "" }, attachTo: document.body });
    stubTrigger(wrapper.find(".yd-date-picker").element);
    stubAll(wrapper.element, ".yd-date-picker");
    await wrapper.find("input").trigger("click");
    await nextTick();
    await nextTick();

    const panel = document.body.querySelector<HTMLElement>(".yd-date-picker__panel");
    expect(panel).not.toBeNull();
    assertPositioned(panel!, "date-picker");
    // 日历面板有固有宽度 280px，不能被锁成触发器宽度 200px
    expect(panel!.style.width, "date-picker 不应写入 width").toBe("");
  });

  test("date-range-picker：点击打开即写入 fixed 定位", async () => {
    setViewportHeight(800);
    wrapper = mount(YdDateRangePicker, { props: { modelValue: [] }, attachTo: document.body });
    stubTrigger(wrapper.find(".yd-date-range").element);
    stubAll(wrapper.element, ".yd-date-range");
    await wrapper.find("input").trigger("click");
    await nextTick();
    await nextTick();

    const panel = document.body.querySelector<HTMLElement>(".yd-date-range__panel");
    expect(panel).not.toBeNull();
    assertPositioned(panel!, "date-range-picker");
    expect(panel!.style.width, "date-range-picker 不应写入 width").toBe("");
  });

  test("cascader：无滚动时打开也被定位（此前靠 scroll 事件顺带触发）", async () => {
    setViewportHeight(800);
    wrapper = mount(YdCascader, {
      props: {
        modelValue: [],
        // 只一级、无子级 ⇒ `scrollActivePathIntoView` 不产生任何滚动
        options: [{ label: "A", value: "a" }],
      },
      attachTo: document.body,
    });
    const trigger = wrapper.find(".yd-cascader").element as HTMLElement;
    stubTrigger(trigger);
    stubAll(wrapper.element, ".yd-cascader");
    await wrapper.find("input").trigger("click");
    await nextTick();
    await nextTick();

    const panel = document.body.querySelector<HTMLElement>(".yd-cascader__dropdown");
    expect(panel).not.toBeNull();
    assertPositioned(panel!, "cascader");
    expect(panel!.style.width, "cascader 不应写入 width").toBe("");
  });
});

describe("useDropdownPosition.fitWidth", () => {
  function setup(options: Record<string, unknown> = {}) {
    const visibleRef = ref(true);
    const targetRef = ref<HTMLElement | null>(null);
    const el = document.createElement("div");
    stubTrigger(el);
    targetRef.value = el;
    const slot = {} as Record<string, unknown>;
    const Comp = defineComponent({
      setup() {
        const api = useDropdownPosition({ targetRef, visibleRef, zIndex: "2000", ...options });
        slot.update = api.updatePosition;
        slot.style = api.style;
        return () => h("div");
      },
    });
    const w = mount(Comp);
    return { w, slot };
  }

  test("默认（fitWidth 未设）：锁成触发器宽度 200px", () => {
    setViewportHeight(800);
    const { w, slot } = setup();
    (slot.update as () => void)();
    const style = slot.style.value as Record<string, string>;
    expect(style.width).toBe("200px");
    expect(style.position).toBe("fixed");
    w.unmount();
  });

  test("fitWidth: false：不写 width，其余定位照常", () => {
    setViewportHeight(800);
    const { w, slot } = setup({ fitWidth: false });
    (slot.update as () => void)();
    const style = slot.style.value as Record<string, string>;
    expect("width" in style).toBe(false);
    expect(style.position).toBe("fixed");
    expect(style.top).toBe("136px");
    expect(style.left).toBe("10px");
    expect(style.maxHeight).toBe("300px");
    w.unmount();
  });

  test("fitWidth: false 时翻转分支同样不写 width", () => {
    // 触发器贴近底部 ⇒ 向上翻
    setViewportHeight(200);
    const { w, slot } = setup({ fitWidth: false });
    (slot.update as () => void)();
    const style = slot.style.value as Record<string, string>;
    expect("width" in style).toBe(false);
    expect(style).toHaveProperty("bottom");
    expect(style).not.toHaveProperty("top");
    w.unmount();
  });

  test("fitWidth: true（显式）与默认等价", () => {
    setViewportHeight(800);
    const a = setup();
    (a.slot.update as () => void)();
    const b = setup({ fitWidth: true });
    (b.slot.update as () => void)();
    expect(a.slot.style.value).toEqual(b.slot.style.value);
    a.w.unmount();
    b.w.unmount();
  });
});

/**
 * 有固有宽度的面板不能被锁成触发器宽度。
 *
 * 真机实测：time-picker 三列各 56px，面板被 `width: rect.width`（140px）锁死后
 * flex 把每列压到 38px —— `colsScrollWidth=114`（3×38），列内数字挤在一起。
 * date-picker 固定 280px 的日历同样被压成 200px（触发器宽）。
 */
describe("面板固有宽度不被触发器宽度覆盖", () => {
  test("time-picker：打开后不写入 width 内联样式", async () => {
    setViewportHeight(800);
    wrapper = mount(YdTimePicker, { props: { modelValue: "12:30:00" }, attachTo: document.body });
    stubTrigger(wrapper.find(".yd-time-picker").element);
    stubAll(wrapper.element, ".yd-time-picker");
    await wrapper.find("input").trigger("click");
    await nextTick();
    await nextTick();

    const panel = document.body.querySelector<HTMLElement>(".yd-time-picker__panel");
    expect(panel).not.toBeNull();
    expect(panel!.style.width, "time-picker 不应写入 width").toBe("");
    expect(panel!.style.position, "仍然要被定位").toBe("fixed");
  });
});

/**
 * 横向钳位：`left: rect.left` 是无条件硬写，触发器靠右时浮层会整片伸出视口。
 *
 * 浮层是 `position: fixed`，横向没有滚动条能把它拉回来 —— 被挡住的那部分
 * （日历右半、级联最后一列）**永远够不着**。真机实测（1246 宽视口、触发器贴
 * 右缘）：日历溢出 241px、双日历 267px、级联 143px、时间选择器 163px。
 *
 * ⚠️ 宽度必须取浮层**实测**宽度（`panelRef`），回落到触发器宽度时对有固有宽度
 * 的面板会算出偏右的 `left` —— 双日历按 240px 触发器估宽只左移 240，仍溢出 267px。
 */
describe("useDropdownPosition 横向钳位", () => {
  function setupClamp(triggerLeft: number, triggerWidth: number, panelWidth: number | null) {
    const visibleRef = ref(true);
    const targetRef = ref<HTMLElement | null>(null);
    const el = document.createElement("div");
    el.getBoundingClientRect = () =>
      ({
        left: triggerLeft,
        right: triggerLeft + triggerWidth,
        top: 100,
        bottom: 132,
        width: triggerWidth,
        height: 32,
      }) as DOMRect;
    targetRef.value = el;

    const panelEl = document.createElement("div");
    if (panelWidth !== null) {
      panelEl.getBoundingClientRect = () => ({ width: panelWidth }) as DOMRect;
    }
    const panelRef = ref<HTMLElement | null>(panelWidth === null ? null : panelEl);

    const slot = {} as Record<string, unknown>;
    const Comp = defineComponent({
      setup() {
        const api = useDropdownPosition({
          targetRef,
          visibleRef,
          zIndex: "2000",
          fitWidth: false,
          panelRef,
        });
        slot.update = api.updatePosition;
        slot.style = api.style;
        return () => h("div");
      },
    });
    const w = mount(Comp);
    return { w, slot };
  }

  test("有固有宽度的面板贴右缘时向左钳位（280px 面板、视口 1246）", () => {
    Object.defineProperty(window, "innerWidth", {
      value: 1246,
      configurable: true,
      writable: true,
    });
    const { w, slot } = setupClamp(1207, 200, 280);
    (slot.update as () => void)();
    const style = slot.style.value as Record<string, string>;
    // 1246 - 280 - 8 = 958
    expect(style.left).toBe("958px");
    w.unmount();
  });

  test("触发器在左侧时 left 保持原值（钳位不改变正常位置）", () => {
    Object.defineProperty(window, "innerWidth", {
      value: 1246,
      configurable: true,
      writable: true,
    });
    const { w, slot } = setupClamp(10, 200, 280);
    (slot.update as () => void)();
    expect((slot.style.value as Record<string, string>).left).toBe("10px");
    w.unmount();
  });

  test("面板宽度未知时回落到触发器宽度估算", () => {
    Object.defineProperty(window, "innerWidth", {
      value: 1246,
      configurable: true,
      writable: true,
    });
    const { w, slot } = setupClamp(1207, 200, null);
    (slot.update as () => void)();
    // 1246 - 200 - 8 = 1038
    expect((slot.style.value as Record<string, string>).left).toBe("1038px");
    w.unmount();
  });

  test("面板比视口还宽时贴住左边界（不产生负 left）", () => {
    Object.defineProperty(window, "innerWidth", { value: 300, configurable: true, writable: true });
    const { w, slot } = setupClamp(250, 100, 600);
    (slot.update as () => void)();
    expect((slot.style.value as Record<string, string>).left).toBe("8px");
    w.unmount();
  });

  test("正向对照：空间充足时左侧位置逐字节不变", () => {
    Object.defineProperty(window, "innerWidth", {
      value: 1246,
      configurable: true,
      writable: true,
    });
    const { w, slot } = setupClamp(500, 200, 280);
    (slot.update as () => void)();
    expect((slot.style.value as Record<string, string>).left).toBe("500px");
    w.unmount();
  });

  test("viewportPadding 可覆盖默认 8", () => {
    Object.defineProperty(window, "innerWidth", {
      value: 1246,
      configurable: true,
      writable: true,
    });
    const visibleRef = ref(true);
    const targetRef = ref<HTMLElement | null>(null);
    const el = document.createElement("div");
    el.getBoundingClientRect = () =>
      ({ left: 1207, right: 1407, top: 100, bottom: 132, width: 200, height: 32 }) as DOMRect;
    targetRef.value = el;
    const panelEl = document.createElement("div");
    panelEl.getBoundingClientRect = () => ({ width: 280 }) as DOMRect;
    const slot = {} as Record<string, unknown>;
    const Comp = defineComponent({
      setup() {
        const api = useDropdownPosition({
          targetRef,
          visibleRef,
          fitWidth: false,
          panelRef: ref<HTMLElement | null>(panelEl),
          viewportPadding: 24,
        });
        slot.update = api.updatePosition;
        slot.style = api.style;
        return () => h("div");
      },
    });
    const w = mount(Comp);
    (slot.update as () => void)();
    // 1246 - 280 - 24 = 942
    expect((slot.style.value as Record<string, string>).left).toBe("942px");
    w.unmount();
  });
});
