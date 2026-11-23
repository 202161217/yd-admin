/**
 * `v-memo` 依赖列表漏项 —— **标签拖拽的全部视觉反馈失效**（第九批）。
 *
 * `v-memo` 的语义是：依赖数组**逐项浅比较**，全部相等就**跳过整棵子树的重渲染**。
 * 它不会「只跳过没变的部分」，而是整块跳过 —— 因此模板里任何读到但**没写进依赖数组**
 * 的响应式值，都会在它变化时保持旧值。
 *
 * `tab-bar.vue` 的两个 `v-for` 分支（虚拟滚动 / 普通）都写了：
 *
 * ```html
 * v-memo="[modelValue === tab.key, tab.label, tab.disabled, tab.closable]"
 * ```
 *
 * 而同一个元素上还有三处状态类：
 *
 * ```html
 * [e('tab--dragging')]:       dragIndex === index
 * [e('tab--placeholder')]:    placeholderIndex === index
 * [e('tab--touch-dragging')]: touchDragState.isDragging
 * ```
 *
 * 以及 `:tabindex="tab.key === tabbableKey ? 0 : -1"`。
 *
 * 拖拽期间 `modelValue` / `label` / `disabled` / `closable` **全都不变**，
 * 于是 `v-memo` 判定「无需更新」—— 三个类名永远停在初始状态。
 *
 * ## 实测的观感差异（这就是用户看到的东西）
 *
 * 插入指示线（`v-if="showInsertIndicator"`，**不在** v-memo 内）正常跟随鼠标移动，
 * 所以**看起来**拖拽是工作的；但被拖的标签不高亮、目标位置也没有占位轮廓。
 * 用户唯一的反馈是一根孤零零的竖线，看不出「我抓的是哪个」「它要落到哪」。
 *
 * 修复前的实测输出（happy-dom）：
 *
 * ```
 * after dragstart: yd-tabs__tab ;; yd-tabs__tab ;; yd-tabs__tab   ← 没有任何 --dragging
 * after dragover:  yd-tabs__tab ;; yd-tabs__tab ;; yd-tabs__tab   ← 没有 --placeholder
 * after touchstart:（同上前缀）                                    ← 没有 --touch-dragging
 * ```
 *
 * 修复后同一探针输出 `--dragging` / `--placeholder` / `--touch-dragging` 全部就位。
 *
 * ## 为什么既有测试没发现
 *
 * 交互被测的是**副作用**（`emit("reorder")` / `emit("drag-end")`），
 * 事件派发不依赖重渲染；而视觉状态没有任何断言。
 * 「能拖动、能重排」与「拖的时候看得见」是两件事。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import TabBar from "../src/components/navigation/tabs/tab-bar.vue";

function touchEvent(
  type: string,
  touches: Array<{ clientX: number; clientY: number }>,
): TouchEvent {
  return new TouchEvent(type, {
    touches: touches as unknown as Touch[],
    bubbles: true,
    cancelable: true,
  });
}

function mountTabBar(tabCount = 3) {
  return mount(TabBar, {
    props: {
      tabs: Array.from({ length: tabCount }, (_, i) => ({
        key: String.fromCharCode(97 + i),
        label: String.fromCharCode(65 + i),
      })),
    },
    attachTo: document.body,
  });
}

function tabClasses(w: ReturnType<typeof mountTabBar>): string[] {
  return w.findAll(".yd-tabs__tab").map((t) => t.classes().join(" "));
}

describe("YdTabs — v-memo 必须覆盖拖拽状态", () => {
  test("鼠标拖拽：dragstart 后被拖标签带上 --dragging", async () => {
    const w = mountTabBar();
    await nextTick();
    // 正对照：初始态确实没有
    expect(tabClasses(w).every((c) => !c.includes("--dragging"))).toBe(true);

    await w.findAll(".yd-tabs__tab")[0]!.trigger("dragstart");
    await nextTick();

    expect(tabClasses(w)[0]).toContain("yd-tabs__tab--dragging");
    // 其余标签不应带
    expect(tabClasses(w)[1]).not.toContain("--dragging");
    w.unmount();
  });

  test("鼠标拖拽：dragover 后目标位置带上 --placeholder", async () => {
    const w = mountTabBar();
    await nextTick();

    await w.findAll(".yd-tabs__tab")[0]!.trigger("dragstart");
    await nextTick();
    await w.findAll(".yd-tabs__tab")[2]!.trigger("dragover", { clientX: 300 });
    await nextTick();

    const cls = tabClasses(w);
    expect(cls.some((c) => c.includes("yd-tabs__tab--placeholder"))).toBe(true);
    w.unmount();
  });

  test("触摸拖拽：touchstart 后所有标签带上 --touch-dragging", async () => {
    const w = mountTabBar();
    await nextTick();
    expect(tabClasses(w).every((c) => !c.includes("--touch-dragging"))).toBe(true);

    w.findAll(".yd-tabs__tab")[0]!.element.dispatchEvent(
      touchEvent("touchstart", [{ clientX: 100, clientY: 20 }]),
    );
    await nextTick();

    // 触摸拖拽是「整体进入拖拽模式」，三个标签都应带上
    expect(tabClasses(w).filter((c) => c.includes("yd-tabs__tab--touch-dragging"))).toHaveLength(3);
    w.unmount();
  });

  test("拖拽结束后类名全部清除", async () => {
    const w = mountTabBar();
    await nextTick();

    await w.findAll(".yd-tabs__tab")[0]!.trigger("dragstart");
    await nextTick();
    await w.findAll(".yd-tabs__tab")[0]!.trigger("dragend");
    await nextTick();

    const cls = tabClasses(w);
    expect(cls.every((c) => !c.includes("--dragging"))).toBe(true);
    expect(cls.every((c) => !c.includes("--placeholder"))).toBe(true);
    w.unmount();
  });

  test("v-memo 内既有依赖仍生效（label / active / disabled）", async () => {
    const w = mountTabBar();
    await nextTick();

    // label 变更（memo 内）→ 必须刷新
    await w.setProps({
      tabs: [
        { key: "a", label: "TITLE-CHANGED" },
        { key: "b", label: "B" },
        { key: "c", label: "C" },
      ],
    });
    await nextTick();
    expect(w.html()).toContain("TITLE-CHANGED");

    // modelValue 变更（memo 内）→ active 类必须转移
    await w.setProps({ modelValue: "b" });
    await nextTick();
    const cls = tabClasses(w);
    expect(cls[0]).not.toContain("--active");
    expect(cls[1]).toContain("--active");

    // disabled 变更（memo 内）→ 必须刷新
    await w.setProps({
      tabs: [
        { key: "a", label: "TITLE-CHANGED" },
        { key: "b", label: "B", disabled: true },
        { key: "c", label: "C" },
      ],
    });
    await nextTick();
    expect(tabClasses(w)[1]).toContain("--disabled");
    w.unmount();
  });

  test("tabbableKey 变化必须反映到 tabindex（memo 内依赖）", async () => {
    const w = mount(TabBar, {
      props: {
        tabs: [
          { key: "a", label: "A" },
          { key: "b", label: "B" },
        ],
        modelValue: "a",
      },
      attachTo: document.body,
    });
    await nextTick();
    expect(w.findAll(".yd-tabs__tab")[0]!.attributes("tabindex")).toBe("0");
    expect(w.findAll(".yd-tabs__tab")[1]!.attributes("tabindex")).toBe("-1");

    await w.setProps({ modelValue: "b" });
    await nextTick();
    expect(w.findAll(".yd-tabs__tab")[0]!.attributes("tabindex")).toBe("-1");
    expect(w.findAll(".yd-tabs__tab")[1]!.attributes("tabindex")).toBe("0");
    w.unmount();
  });
});
