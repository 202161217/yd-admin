import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, h, ref, nextTick } from "vue";
import YdPromptLibrary from "../src/components/base/prompt-library/prompt-library.vue";
import type { PromptTemplate } from "../src/components/base/prompt-library/types";

const LIST_A: PromptTemplate[] = [
  { id: "a1", title: "Alpha one", category: "alpha" },
  { id: "b1", title: "Beta one", category: "beta" },
];
const LIST_B: PromptTemplate[] = [{ id: "c1", title: "Gamma one", category: "gamma" }];

function mountHost(initial: PromptTemplate[]) {
  const Host = defineComponent({
    setup() {
      const list = ref<PromptTemplate[]>(initial);
      return { list };
    },
    render() {
      return h(YdPromptLibrary, { templates: this.list });
    },
  });
  return mount(Host, { attachTo: document.body });
}

describe("YdPromptLibrary 选中的分类消失后的回落", () => {
  test("替换模板清单后仍有可聚焦 tab，且面板不指向悬空 id", async () => {
    const w = mountHost(LIST_A);
    await nextTick();

    // 正对照：初始两个分类 + 「全部」
    const tabsBefore = w.findAll('[role="tab"]');
    expect(tabsBefore.map((t) => t.text())).toEqual(["全部", "alpha", "beta"]);

    await tabsBefore[2]!.trigger("click");
    await nextTick();
    expect(w.findAll('[role="tab"]')[2]!.attributes("aria-selected")).toBe("true");

    // beta 分类消失
    (w.vm as unknown as { list: PromptTemplate[] }).list = LIST_B;
    await nextTick();
    await nextTick();

    const tabsAfter = w.findAll('[role="tab"]');
    expect(tabsAfter.map((t) => t.text())).toEqual(["全部", "gamma"]);

    // ① 回落到「全部」：恰好一个 aria-selected
    expect(tabsAfter.map((t) => t.attributes("aria-selected"))).toEqual(["true", "false"]);

    // ② 键盘可达：恰好一个 tabindex="0"
    expect(tabsAfter.filter((t) => t.attributes("tabindex") === "0")).toHaveLength(1);

    // ③ 面板展示全部内容，且 aria-labelledby 指向真实存在的元素
    const panel = w.find('[role="tabpanel"]');
    expect(panel.exists()).toBe(true);
    expect(panel.text()).toContain("Gamma one");
    const labelledBy = panel.attributes("aria-labelledby");
    expect(labelledBy).toBeTruthy();
    expect(document.getElementById(labelledBy!)).not.toBeNull();
    expect(document.getElementById(labelledBy!)!.textContent).toBe("全部");

    w.unmount();
    document.body.innerHTML = "";
  });

  test("显式 categories 移除选中项同样回落", async () => {
    const Host = defineComponent({
      setup() {
        const cats = ref<string[]>(["alpha", "beta"]);
        return { cats };
      },
      render() {
        return h(YdPromptLibrary, {
          templates: LIST_A,
          categories: (this as unknown as { cats: string[] }).cats,
        });
      },
    });
    const w = mount(Host, { attachTo: document.body });
    await nextTick();

    const tabs = w.findAll('[role="tab"]');
    await tabs[2]!.trigger("click");
    await nextTick();
    expect(w.findAll('[role="tab"]')[2]!.attributes("aria-selected")).toBe("true");

    (w.vm as unknown as { cats: string[] }).cats = ["alpha"];
    await nextTick();
    await nextTick();

    const after = w.findAll('[role="tab"]');
    expect(after.map((t) => t.text())).toEqual(["全部", "alpha"]);
    expect(after.map((t) => t.attributes("aria-selected"))).toEqual(["true", "false"]);
    expect(after.filter((t) => t.attributes("tabindex") === "0")).toHaveLength(1);
    expect(w.find('[role="tabpanel"]').text()).toContain("Beta one");

    w.unmount();
    document.body.innerHTML = "";
  });

  test("分类消失期间回落到‘全部’，分类补回后恢复原选择", async () => {
    const w = mountHost(LIST_A);
    await nextTick();
    await w.findAll('[role="tab"]')[2]!.trigger("click");
    await nextTick();

    (w.vm as unknown as { list: PromptTemplate[] }).list = LIST_B;
    await nextTick();
    await nextTick();
    expect(w.findAll('[role="tab"]')[0]!.attributes("aria-selected")).toBe("true");

    // 内部选择只是被「夹住」而非销毁：清单恢复后用户的分类选择应当回来
    (w.vm as unknown as { list: PromptTemplate[] }).list = LIST_A;
    await nextTick();
    await nextTick();
    expect(w.findAll('[role="tab"]').map((t) => t.attributes("aria-selected"))).toEqual([
      "false",
      "false",
      "true",
    ]);

    w.unmount();
    document.body.innerHTML = "";
  });

  test("正对照：不替换清单时点击分类照常生效", async () => {
    const w = mountHost(LIST_A);
    await nextTick();
    const tabs = w.findAll('[role="tab"]');
    await tabs[1]!.trigger("click");
    await nextTick();
    const after = w.findAll('[role="tab"]');
    expect(after.map((t) => t.attributes("aria-selected"))).toEqual(["false", "true", "false"]);
    expect(after[1]!.attributes("tabindex")).toBe("0");
    expect(w.find('[role="tabpanel"]').text()).toContain("Alpha one");
    expect(w.find('[role="tabpanel"]').text()).not.toContain("Beta one");
    w.unmount();
    document.body.innerHTML = "";
  });
});
