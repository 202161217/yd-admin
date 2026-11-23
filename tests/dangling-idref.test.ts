import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdSelect from "../src/components/base/select/select.vue";
import YdPromptLibrary from "../src/components/base/prompt-library/prompt-library.vue";
import YdFeedbackButtons from "../src/components/base/feedback-buttons/feedback-buttons.vue";

/**
 * 悬空 idref 守卫（第五十轮）
 *
 * `aria-activedescendant` / `aria-controls` 指向一个**未渲染**的元素比不写更糟：
 * 读屏会尝试跳转到一个空目标。三个组件都在「关闭 / 加载 / 面板未展开」时留下过悬空引用。
 */

const opts = [
  { label: "A", value: "a" },
  { label: "B", value: "b" },
];

function activeDescendant(el: Element | null): string | null {
  return el ? el.getAttribute("aria-activedescendant") : null;
}

function resolvable(id: string | null): boolean {
  return id ? document.getElementById(id) !== null : true;
}

/** 收集 root 内所有指向不存在元素的 aria-* idref */
function danglingIn(root: ParentNode, attrs: string[]): Array<{ attr: string; ref: string }> {
  const out: Array<{ attr: string; ref: string }> = [];
  for (const el of root.querySelectorAll("*")) {
    for (const attr of attrs) {
      const ref = el.getAttribute(attr);
      if (ref && document.getElementById(ref) === null) out.push({ attr, ref });
    }
  }
  return out;
}

async function flush(times = 2): Promise<void> {
  for (let i = 0; i < times; i++) await nextTick();
}

/**
 * 断言失败时测试体内的 `wrapper.unmount()` 不会执行，残留节点会污染后续用例 ——
 * 统一在这里登记，afterEach 兜底卸载并清空 body。
 */
const mounted: Array<{ unmount: () => void }> = [];
afterEach(() => {
  while (mounted.length) mounted.pop()?.unmount();
  document.body.textContent = "";
});

function track<T extends { unmount: () => void }>(wrapper: T): T {
  mounted.push(wrapper);
  return wrapper;
}

describe("YdSelect aria-activedescendant 与下拉渲染同源", () => {
  async function mountSelect() {
    const wrapper = track(
      mount(YdSelect, {
        props: { options: opts, modelValue: "a", filterable: true },
        attachTo: document.body,
      }),
    );
    const input = wrapper.find("input");
    await input.trigger("click");
    await flush();
    await input.trigger("keydown", { key: "ArrowDown" });
    await flush();
    return { wrapper, input };
  }

  test("展开且高亮时指向真实存在的选项", async () => {
    const { wrapper } = await mountSelect();
    const id = activeDescendant(wrapper.find("input").element);
    expect(id).toBeTruthy();
    expect(resolvable(id)).toBe(true);
    expect(wrapper.find("input").attributes("aria-expanded")).toBe("true");
    expect(danglingIn(wrapper.element, ["aria-activedescendant"])).toHaveLength(0);
  });

  test("点击外部关闭后撤销引用（此前保留悬空 idref）", async () => {
    const { wrapper } = await mountSelect();
    document.body.click();
    await flush();
    const el = wrapper.find("input").element;
    expect(el.getAttribute("aria-expanded")).toBe("false");
    expect(activeDescendant(el)).toBeNull();
    expect(danglingIn(wrapper.element, ["aria-activedescendant"])).toHaveLength(0);
  });

  test("close() 命令关闭后撤销引用", async () => {
    const { wrapper } = await mountSelect();
    (wrapper.vm as unknown as { close: () => void }).close();
    await flush();
    const el = wrapper.find("input").element;
    expect(el.getAttribute("aria-expanded")).toBe("false");
    expect(activeDescendant(el)).toBeNull();
    expect(danglingIn(wrapper.element, ["aria-activedescendant"])).toHaveLength(0);
  });

  test("回车选中并关闭后撤销引用", async () => {
    const { wrapper, input } = await mountSelect();
    await input.trigger("keydown", { key: "Enter" });
    await flush();
    const el = wrapper.find("input").element;
    expect(el.getAttribute("aria-expanded")).toBe("false");
    expect(activeDescendant(el)).toBeNull();
    expect(danglingIn(wrapper.element, ["aria-activedescendant"])).toHaveLength(0);
  });

  test("重新展开后引用回来且可解析（不是永久抹掉）", async () => {
    const { wrapper, input } = await mountSelect();
    document.body.click();
    await flush();
    expect(activeDescendant(wrapper.find("input").element)).toBeNull();

    await input.trigger("click");
    await flush(3);
    await input.trigger("keydown", { key: "ArrowDown" });
    await flush();
    const id = activeDescendant(wrapper.find("input").element);
    expect(id).toBeTruthy();
    expect(resolvable(id)).toBe(true);
  });
});

describe("YdPromptLibrary 加载态不产生悬空 aria-controls", () => {
  const templates = [
    { id: "1", title: "写摘要", content: "总结 {topic}", category: "写作" },
    { id: "2", title: "改代码", content: "重构 {file}", category: "工程" },
  ];

  test("正常态：tab 的 aria-controls 指向真实 panel", () => {
    const wrapper = track(
      mount(YdPromptLibrary, { props: { templates }, attachTo: document.body }),
    );
    const tabs = wrapper.findAll('[role="tab"]');
    expect(tabs.length).toBeGreaterThan(0);
    for (const tab of tabs) {
      const ref = tab.attributes("aria-controls");
      expect(ref).toBeTruthy();
      expect(document.getElementById(ref!)).not.toBeNull();
    }
    expect(danglingIn(wrapper.element, ["aria-controls"])).toHaveLength(0);
  });

  test("加载态：tab 仍在但撤销 aria-controls（panel 未渲染）", () => {
    const wrapper = track(
      mount(YdPromptLibrary, { props: { templates, loading: true }, attachTo: document.body }),
    );
    const tabs = wrapper.findAll('[role="tab"]');
    expect(tabs.length).toBeGreaterThan(0);
    for (const tab of tabs) {
      expect(tab.attributes("aria-controls")).toBeUndefined();
    }
    expect(danglingIn(wrapper.element, ["aria-controls"])).toHaveLength(0);
  });

  test("切回非加载态后引用恢复", async () => {
    const wrapper = track(
      mount(YdPromptLibrary, { props: { templates, loading: true }, attachTo: document.body }),
    );
    await wrapper.setProps({ loading: false });
    await flush();
    const tabs = wrapper.findAll('[role="tab"]');
    for (const tab of tabs) {
      const ref = tab.attributes("aria-controls");
      expect(ref).toBeTruthy();
      expect(document.getElementById(ref!)).not.toBeNull();
    }
  });
});

describe("YdFeedbackButtons aria-controls 跟随反馈面板渲染", () => {
  test("默认（showFeedbackForm=false）：点踩按钮没有 aria-controls", () => {
    const wrapper = track(mount(YdFeedbackButtons, { attachTo: document.body }));
    expect(wrapper.find("[aria-controls]").exists()).toBe(false);
    expect(danglingIn(wrapper.element, ["aria-controls"])).toHaveLength(0);
  });

  test("开启反馈入口但未点踩：面板未渲染，故无 aria-controls", () => {
    const wrapper = track(
      mount(YdFeedbackButtons, { props: { showFeedbackForm: true }, attachTo: document.body }),
    );
    expect(wrapper.find("[aria-controls]").exists()).toBe(false);
    expect(danglingIn(wrapper.element, ["aria-controls"])).toHaveLength(0);
  });

  test("点踩后面板渲染，aria-controls 指向真实 panel 且 aria-expanded=true", async () => {
    const wrapper = track(
      mount(YdFeedbackButtons, { props: { showFeedbackForm: true }, attachTo: document.body }),
    );
    const dislike = wrapper.findAll("button")[1];
    expect(dislike).toBeTruthy();
    await dislike!.trigger("click");
    await flush();
    const ref = dislike!.attributes("aria-controls");
    expect(ref).toBeTruthy();
    expect(document.getElementById(ref!)).not.toBeNull();
    expect(dislike!.attributes("aria-expanded")).toBe("true");
    expect(danglingIn(wrapper.element, ["aria-controls"])).toHaveLength(0);
  });
});
