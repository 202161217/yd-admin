/**
 * 回归：同页两个 YdSelect 的选项 id 必须不同。
 *
 * 修复前，选项 id 与 `aria-activedescendant` 都用裸 `yd-select-option-${flatIndex}`，
 * 每个实例的 `__flatIndex` 都从 0 起 ⇒ 同页两个实例产出完全相同的 id 串。
 * `aria-activedescendant` 指向重复 id 时读屏会播报另一实例的选项或干脆不播报，
 * 属完全静默的无障碍失效（HTML id 必须全文档唯一）。
 *
 * ⚠️ 两个实例必须挂在**同一个 app** 里：`useId()` 的计数器按 app 作用域递增，
 * 两次独立 `mount()` 各建一个 app，都会从 `v-0` 起 —— 那样的对比结论是假的。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount, type VueWrapper } from "@vue/test-utils";
import { defineComponent, h, nextTick } from "vue";
import YdSelect from "../src/components/base/select/select.vue";

const OPTS = [
  { label: "一", value: "a" },
  { label: "二", value: "b" },
];

let wrapper: VueWrapper | null = null;
afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
  document.body.innerHTML = "";
});

function mountPair() {
  const host = defineComponent({
    render: () => [
      h("div", { class: "slot-a" }, [h(YdSelect, { modelValue: "", options: OPTS })]),
      h("div", { class: "slot-b" }, [h(YdSelect, { modelValue: "", options: OPTS })]),
    ],
  });
  return mount(host, { attachTo: document.body });
}

/** 点开某个实例的下拉，返回它渲染出的 option id 列表 */
async function openAndCollect(w: VueWrapper, slotClass: string): Promise<string[]> {
  const combobox = w.find(`.${slotClass} [role="combobox"]`);
  expect(combobox.exists()).toBe(true);
  await combobox.trigger("click");
  await nextTick();
  // 下拉在 Teleport 到 body 的容器里，按当前可见的那个 listbox 取
  const lists = [...document.querySelectorAll<HTMLElement>('[role="listbox"]')];
  expect(lists.length).toBeGreaterThan(0);
  const last = lists[lists.length - 1]!;
  return [...last.querySelectorAll<HTMLElement>('[role="option"]')].map((el) => el.id);
}

describe("YdSelect option id uniqueness", () => {
  test("two instances in one app produce disjoint option ids", async () => {
    wrapper = mountPair();

    const first = await openAndCollect(wrapper, "slot-a");
    expect(first.length).toBe(2);
    // 关掉第一个，避免两个 listbox 同时存在时取错容器
    await wrapper.find('.slot-a [role="combobox"]').trigger("click");
    await nextTick();

    const second = await openAndCollect(wrapper, "slot-b");
    expect(second.length).toBe(2);

    expect(first.filter((id) => second.includes(id))).toEqual([]);
  });

  test("aria-activedescendant resolves to the focused option", async () => {
    wrapper = mountPair();
    const combobox = wrapper.find('.slot-a [role="combobox"]');
    await combobox.trigger("click");
    await nextTick();
    await combobox.trigger("keydown", { key: "ArrowDown" });
    await nextTick();

    const active = combobox.attributes("aria-activedescendant");
    expect(active).toBeTruthy();
    const el = document.getElementById(active!);
    expect(el).not.toBeNull();
    expect(el!.getAttribute("role")).toBe("option");
  });

  test("default (non-filterable) combobox also exposes aria-activedescendant", async () => {
    // 修复前 div[role=combobox] 分支完全没绑该属性 —— 键盘能移动、读屏永不播报
    wrapper = mountPair();
    const combobox = wrapper.find('.slot-b [role="combobox"]');
    expect(combobox.element.tagName).toBe("DIV");
    await combobox.trigger("click");
    await nextTick();
    await combobox.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    expect(combobox.attributes("aria-activedescendant")).toBeTruthy();
  });
});
