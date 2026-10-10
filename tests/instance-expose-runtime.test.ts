import { describe, it, expect, beforeEach } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import { defineComponent, h, nextTick, ref, type Component } from "vue";

import YdInput from "../src/components/base/input/input.vue";
import YdTextarea from "../src/components/base/textarea/textarea.vue";
import YdSelect from "../src/components/base/select/select.vue";
import YdConversation from "../src/components/base/conversation/conversation.vue";
import YdModal from "../src/components/feedback/modal/modal.vue";
import YdDrawer from "../src/components/feedback/drawer/drawer.vue";
import YdLoadingBar from "../src/components/feedback/loading-bar/loading-bar.vue";
import YdBackTop from "../src/components/navigation/back-top/back-top.vue";
import YdLayout from "../src/components/layout/layout/layout.vue";
import YdTree from "../src/components/data-display/tree/tree.vue";
import YdList from "../src/components/data-display/list/list.vue";

/**
 * 通过**父组件模板 ref** 读取实例 —— 这才是 `defineExpose` 的公开路径。
 *
 * ⚠️⚠️ 不能用 `wrapper.vm.xxx` 做断言：VTU 的 `vm` 直接暴露 `<script setup>` 的 setup 状态，
 * 即便组件**完全没有** `defineExpose` 也能读到 → 断言会**假绿**。
 * （0.4.11 的教训：`BackTopInstance.visible` 声明了很久、测试里 `wrapper.vm.visible` 也一直是绿的，
 * 但它**从未被 expose** —— 父组件 ref 上根本取不到。）
 */
function mountWithRef(
  Comp: Component,
  props: Record<string, unknown> = {},
  slots?: Record<string, () => unknown>,
) {
  const child = ref<Record<string, unknown> | null>(null);
  const Parent = defineComponent({
    setup() {
      return () => h(Comp as never, { ref: child, ...props }, slots);
    },
  });
  const wrapper = mount(Parent, { attachTo: document.body });
  return { wrapper, api: () => child.value as Record<string, any> };
}

beforeEach(() => {
  document.body.innerHTML = "";
});

describe("实例 expose 运行时可达性（0.4.11 修正的 11 个接口）", () => {
  it("InputInstance：focus / blur / select 可调用、返回 undefined，且真的操作了内部 input", async () => {
    const { api } = mountWithRef(YdInput, { modelValue: "hello" });
    const a = api();
    for (const k of ["focus", "blur", "select"]) expect(typeof a[k]).toBe("function");

    const input = document.querySelector("input") as HTMLInputElement;
    expect(input).toBeTruthy();

    // ⚠️ 必须断言返回值：修正前实现是 `() => ref?.focus()`，返回 `void | undefined`
    expect(a.focus()).toBeUndefined();
    expect(document.activeElement).toBe(input);

    expect(a.select()).toBeUndefined();
    // happy-dom 下 selectionStart/End 应覆盖整个值
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe("hello".length);

    expect(a.blur()).toBeUndefined();
    expect(document.activeElement).not.toBe(input);
  });

  it("TextareaInstance：focus / blur 可调用、返回 undefined，且真的操作了内部 textarea", async () => {
    const { api } = mountWithRef(YdTextarea, { modelValue: "hi" });
    const a = api();
    expect(typeof a.focus).toBe("function");
    expect(typeof a.blur).toBe("function");

    const el = document.querySelector("textarea") as HTMLTextAreaElement;
    expect(el).toBeTruthy();

    expect(a.focus()).toBeUndefined();
    expect(document.activeElement).toBe(el);
    expect(a.blur()).toBeUndefined();
    expect(document.activeElement).not.toBe(el);
  });

  it("SelectInstance：getValue 返回当前 modelValue，getLabel 返回字符串", async () => {
    const { api } = mountWithRef(YdSelect, {
      modelValue: "a",
      options: [
        { label: "Alpha", value: "a" },
        { label: "Beta", value: "b" },
      ],
    });
    const a = api();
    expect(a.getValue()).toBe("a");
    expect(typeof a.getLabel()).toBe("string");
    // 数组型 modelValue 也要能原样取出（声明的联合里有 (string|number)[]）
    const multi = mountWithRef(YdSelect, {
      modelValue: ["a", "b"],
      multiple: true,
      options: [
        { label: "Alpha", value: "a" },
        { label: "Beta", value: "b" },
      ],
    });
    expect(multi.api().getValue()).toEqual(["a", "b"]);
  });

  it("BackTopInstance：visible 真的能从父组件 ref 读到，并随滚动翻转", async () => {
    const { api } = mountWithRef(YdBackTop, { height: 400 });
    await flushPromises();
    const a = api();

    // 这是本轮**补 expose** 的关键断言：模板 ref 上必须存在该键
    expect("visible" in a).toBe(true);
    expect(a.visible).toBe(false);

    document.documentElement.scrollTop = 500;
    document.body.scrollTop = 500;
    window.dispatchEvent(new Event("scroll"));
    await nextTick();
    expect(a.visible).toBe(true);

    expect(typeof a.back).toBe("function");
    expect(typeof a.scrollToTop).toBe("function");
  });

  it("ListInstance：scrollTo / scrollToIndex 可调用且不抛错", async () => {
    const { api } = mountWithRef(YdList, {
      dataSource: [{ title: "1" }, { title: "2" }],
      height: 200,
    });
    const a = api();
    expect(typeof a.scrollTo).toBe("function");
    expect(typeof a.scrollToIndex).toBe("function");
    expect(() => a.scrollTo({ top: 20 })).not.toThrow();
    expect(() => a.scrollToIndex(1)).not.toThrow();
  });

  it("LoadingBarInstance：getSize / getColor 读得到实例内部状态", async () => {
    const { api } = mountWithRef(YdLoadingBar, { size: "large", color: "#f00" });
    const a = api();
    for (const k of ["start", "finish", "setPercent", "error", "getSize", "getColor"]) {
      expect(typeof a[k]).toBe("function");
    }
    expect(a.getSize()).toBe("large");
    expect(a.getColor()).toBe("#f00");
  });

  it("ModalInstance：getDragOffset / getFullscreen 可调用", async () => {
    const { api } = mountWithRef(YdModal, { modelValue: true, fullscreen: false });
    await flushPromises();
    const a = api();
    expect(a.getDragOffset()).toEqual({ x: 0, y: 0 });
    expect(a.getFullscreen()).toBe(false);
    expect(typeof a.open).toBe("function");
    expect(typeof a.close).toBe("function");
  });

  it("DrawerInstance：focusFirst 可调用（a11y 入口）", async () => {
    const { api } = mountWithRef(YdDrawer, { modelValue: true });
    await flushPromises();
    const a = api();
    expect(typeof a.focusFirst).toBe("function");
    expect(a.focusFirst()).toBeUndefined();
    expect(typeof a.open).toBe("function");
    expect(typeof a.close).toBe("function");
  });

  it("ConversationInstance：getIsAtBottom / followIfAtBottom / preserveScroll 可达；isAtBottom 已删除", async () => {
    const { api } = mountWithRef(YdConversation, {}, { default: () => "<p>msg</p>" });
    const a = api();
    expect(typeof a.getIsAtBottom()).toBe("boolean");
    expect(typeof a.scrollToBottom).toBe("function");
    expect(a.followIfAtBottom()).toBeUndefined();

    // preserveScroll 返回 Promise<number>
    const anchor = document.createElement("div");
    const p = a.preserveScroll(anchor, () => {});
    expect(p).toBeInstanceOf(Promise);
    expect(typeof (await p)).toBe("number");

    // ⚠️ 回归防线：这个成员是「声明了但从未 expose」的假成员，必须真的不存在
    expect("isAtBottom" in a).toBe(false);
    expect(a.isAtBottom).toBeUndefined();
  });

  it("TreeInstance：getIndeterminateKeys 可达、scrollToNode / setSelectedKeys 返回 Promise；4 个假数据成员已删除", async () => {
    const data = [
      { key: "1", label: "one", children: [{ key: "1-1", label: "one-one" }] },
      { key: "2", label: "two" },
    ];
    const { api } = mountWithRef(YdTree, { data, checkable: true });
    await flushPromises();
    const a = api();

    expect(Array.isArray(a.getIndeterminateKeys())).toBe(true);
    expect(Array.isArray(a.getSelectedKeys())).toBe(true);
    expect(Array.isArray(a.getCheckedKeys())).toBe(true);
    expect(Array.isArray(a.getExpandedKeys())).toBe(true);

    expect(a.scrollToNode("1") instanceof Promise).toBe(true);
    expect(a.setSelectedKeys(["1"]) instanceof Promise).toBe(true);
    expect(typeof a.setCheckedKeys).toBe("function");
    expect(typeof a.setExpandedKeys).toBe("function");
    expect(typeof a.expandAll).toBe("function");
    expect(typeof a.collapseAll).toBe("function");

    // ⚠️ 回归防线：这 4 个 Ref 数据成员从未被 expose，必须真的不存在
    for (const k of ["selectedKeys", "checkedKeys", "expandedKeys", "indeterminateKeys"]) {
      expect(k in a).toBe(false);
      expect(a[k]).toBeUndefined();
    }
  });

  it("LayoutInstance：全屏四件套从模板 ref 上真的可用", async () => {
    const { api } = mountWithRef(YdLayout, {}, { default: () => "content" });
    await flushPromises();
    const a = api();

    expect(a.isFullscreen).toBe(false);
    expect(a.fullscreenTabKey).toBe("");

    a.enterFullscreen("tab-1");
    await nextTick();
    expect(a.isFullscreen).toBe(true);
    expect(a.fullscreenTabKey).toBe("tab-1");

    a.exitFullscreen();
    await nextTick();
    expect(a.isFullscreen).toBe(false);
    expect(a.fullscreenTabKey).toBe("");

    // 原有 10 个方法仍在
    for (const k of [
      "toggleCollapsed",
      "setCollapsed",
      "getCollapsed",
      "getTheme",
      "setTheme",
      "getSiderWidth",
      "setSiderWidth",
      "getHeaderHeight",
      "openSettings",
      "closeSettings",
    ]) {
      expect(typeof a[k]).toBe("function");
    }
  });
});
