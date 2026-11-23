import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdSegmented from "../src/components/base/segmented/segmented.vue";
import YdTabs from "../src/components/navigation/tabs/tabs.vue";
import YdTabBar from "../src/components/navigation/tabs/tab-bar.vue";
import YdMenu from "../src/components/navigation/menu/menu.vue";

const opts = [
  { label: "A", value: "a" },
  { label: "B", value: "b" },
  { label: "C", value: "c" },
];

function tabbables(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>("[tabindex]")).filter(
    (el) => el.getAttribute("tabindex") === "0",
  );
}

describe("roving tabindex — 整组必须有一个可 Tab 的入口", () => {
  describe("YdSegmented", () => {
    test("未选中时回落到首个选项", () => {
      const w = mount(YdSegmented, { props: { options: opts }, attachTo: document.body });
      const buttons = w.findAll("button");
      expect(buttons.map((b) => b.attributes("tabindex"))).toEqual(["0", "-1", "-1"]);
      w.unmount();
    });

    test("未选中时方向键直接选中首个可用项（不跳过它）", async () => {
      const w = mount(YdSegmented, { props: { options: opts }, attachTo: document.body });
      await w.find("[role='radiogroup']").trigger("keydown", { key: "ArrowRight" });
      expect(w.emitted("update:modelValue")).toEqual([["a"]]);
      w.unmount();
    });

    test("已选中时落点跟着选中项走", () => {
      const w = mount(YdSegmented, {
        props: { modelValue: "b", options: opts },
        attachTo: document.body,
      });
      expect(w.findAll("button").map((b) => b.attributes("tabindex"))).toEqual(["-1", "0", "-1"]);
      w.unmount();
    });

    test("选中项被禁用时回落到首个可用项（且不留在 disabled 按钮上）", () => {
      const w = mount(YdSegmented, {
        props: {
          modelValue: "a",
          options: [{ label: "A", value: "a", disabled: true }, ...opts.slice(1)],
        },
        attachTo: document.body,
      });
      const buttons = w.findAll("button");
      expect(buttons.map((b) => b.attributes("tabindex"))).toEqual(["-1", "0", "-1"]);
      expect(buttons[1]!.attributes("disabled")).toBeUndefined();
      w.unmount();
    });

    test("numerc/string 混用不影响落点与选中态同源", () => {
      const w = mount(YdSegmented, {
        props: { modelValue: "1", options: [{ label: "One", value: 1 }, opts[1]!] },
        attachTo: document.body,
      });
      const buttons = w.findAll("button");
      expect(buttons[0]!.attributes("tabindex")).toBe("0");
      expect(buttons[0]!.attributes("aria-checked")).toBe("true");
      w.unmount();
    });

    test("整体 disabled 时整组不可 Tab（无入口是正确的）", () => {
      const w = mount(YdSegmented, { props: { options: opts, disabled: true } });
      expect(w.findAll("button").every((b) => b.attributes("tabindex") === "-1")).toBe(true);
      w.unmount();
    });
  });

  describe("YdTabBar / YdTabs", () => {
    const items = [
      { key: "a", label: "A" },
      { key: "b", label: "B" },
    ];

    test("未传 modelValue 时 tab 栏仍有入口", () => {
      const w = mount(YdTabBar, {
        props: { tabs: items, modelValue: "" },
        attachTo: document.body,
      });
      expect(tabbables(w.element).length).toBe(1);
      expect(w.findAll("[role='tab'][tabindex='0']")[0]!.text()).toBe("A");
      w.unmount();
    });

    test("modelValue 指向已关闭的 tab 时回落到首个", () => {
      const w = mount(YdTabBar, {
        props: { tabs: items, modelValue: "gone" },
        attachTo: document.body,
      });
      expect(tabbables(w.element).length).toBe(1);
      w.unmount();
    });

    test("modelValue 落在禁用 tab 上时回落到可用 tab", () => {
      const w = mount(YdTabBar, {
        props: {
          tabs: [{ key: "a", label: "A", disabled: true }, items[1]!],
          modelValue: "a",
        },
        attachTo: document.body,
      });
      const zero = w.findAll("[role='tab'][tabindex='0']");
      expect(zero.length).toBe(1);
      expect(zero[0]!.text()).toBe("B");
      w.unmount();
    });

    test("虚拟滚动分支与普通分支落点同源", () => {
      const many = Array.from({ length: 15 }, (_, i) => ({ key: `k${i}`, label: `T${i}` }));
      const w = mount(YdTabBar, {
        props: { tabs: many, modelValue: "", virtualScroll: true },
        attachTo: document.body,
      });
      const zero = w.findAll("[role='tab'][tabindex='0']");
      expect(zero.length).toBe(1);
      expect(zero[0]!.text()).toBe("T0");
      w.unmount();
    });

    test("YdTabs 未传 v-model 时 panel 的 aria-labelledby 指向真实 tab", async () => {
      const w = mount(YdTabs, { props: { items }, attachTo: document.body });
      await nextTick();
      const panel = w.find("[role='tabpanel']");
      const labelledby = panel.attributes("aria-labelledby");
      expect(labelledby).toBeTruthy();
      const tabEl = document.getElementById(labelledby!);
      expect(tabEl).toBeTruthy();
      expect(tabEl!.getAttribute("role")).toBe("tab");
      // 且它确实就是那个可 Tab 的 tab
      expect(tabEl!.getAttribute("tabindex")).toBe("0");
      w.unmount();
    });

    test("YdTabs 未传 v-model 时仍有恰好一个 tab 可 Tab", async () => {
      const w = mount(YdTabs, { props: { items }, attachTo: document.body });
      await nextTick();
      expect(tabbables(w.element).filter((el) => el.getAttribute("role") === "tab").length).toBe(1);
      w.unmount();
    });

    test("YdTabs 传了匹配的 v-model 时行为不变", async () => {
      const w = mount(YdTabs, { props: { items, modelValue: "b" }, attachTo: document.body });
      await nextTick();
      const zero = w.findAll("[role='tab'][tabindex='0']");
      expect(zero.length).toBe(1);
      expect(zero[0]!.text()).toBe("B");
      const labelledby = w.find("[role='tabpanel']").attributes("aria-labelledby");
      expect(document.getElementById(labelledby!)!.textContent?.trim()).toBe("B");
      w.unmount();
    });
  });

  describe("YdMenu", () => {
    const menuItems = [
      { key: "a", label: "A" },
      { key: "b", label: "B" },
      { key: "grp", label: "G", children: [{ key: "g1", label: "G1" }] },
    ];

    test("keyboardNavigation 开启时叶子项承载 tabindex=0", async () => {
      const w = mount(YdMenu, {
        props: { items: menuItems, keyboardNavigation: true },
        attachTo: document.body,
      });
      await nextTick();
      const zero = w.findAll("[role='menuitem'][tabindex='0']");
      expect(zero.length).toBe(1);
      // 落点必须是叶子项，不能落在子菜单容器上（它的方向键由自身处理）
      expect(zero[0]!.attributes("data-menu-key")).toBe("a");
      w.unmount();
    });

    test("选中项是叶子时落点跟着选中项走", async () => {
      const w = mount(YdMenu, {
        props: { items: menuItems, keyboardNavigation: true, modelValue: "b" },
        attachTo: document.body,
      });
      await nextTick();
      const zero = w.findAll("[role='menuitem'][tabindex='0']");
      expect(zero.length).toBe(1);
      expect(zero[0]!.attributes("data-menu-key")).toBe("b");
      w.unmount();
    });

    test("选中项有子菜单时不占用落点（它的触发器始终可 Tab）", async () => {
      const w = mount(YdMenu, {
        props: { items: menuItems, keyboardNavigation: true, modelValue: "grp" },
        attachTo: document.body,
      });
      await nextTick();
      const zero = w.findAll("[role='menuitem'][tabindex='0']");
      expect(zero.length).toBe(1);
      expect(zero[0]!.attributes("data-menu-key")).toBe("a");
      // 子菜单触发器独立可 Tab，仍是 0
      expect(w.find("[role='button'][tabindex='0']").exists()).toBe(true);
      w.unmount();
    });

    test("keyboardNavigation 关闭时叶子项不带 tabindex（保持原行为）", async () => {
      const w = mount(YdMenu, { props: { items: menuItems }, attachTo: document.body });
      await nextTick();
      const leaves = w.findAll("div.yd-menu__item[role='menuitem']");
      expect(leaves.length).toBe(2);
      expect(leaves.every((m) => m.attributes("tabindex") === undefined)).toBe(true);
      w.unmount();
    });
  });
});
