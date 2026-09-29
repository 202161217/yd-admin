/**
 * YdContextMenu —— `renderItems` 归一化层的**端到端接线断言**。
 *
 * 背景：`ContextMenuItem` 是判别联合（`ContextMenuActionItem | ContextMenuSeparatorItem`），
 * 且判别字段写成 `separator?: false`（**可选**）。Vue 模板的 `v-if/v-else` 对**可选**判别
 * 属性不做成员收窄，所以 `context-menu.vue` 里加了一层 `renderItems` computed，
 * 把联合归一化成「已收窄」的条目再交给模板渲染。
 *
 * ⚠️ 为什么必须有这个文件：`renderItems` 是**纯函数式的中间层**，
 * 删掉它、把模板改回直接遍历 `props.items` 时，`vue-tsc` 只会在 `src/**` 上报错
 * （tests 不在其 include 内），而 **vitest 侧一个用例都不会红** ——
 * 因为渲染结果恰好一致（`v-if="item.separator"` 本来就正确）。
 *
 * 真正能区分两种实现的**唯一可观察量**是 `ArrowRight`：
 * 它读 `interactableItems[focusedIndex].children`，而 `interactableItems`
 * 只由归一化层产出。若归一化缺失（或集合被分隔线/disabled 污染），
 * 索引基准偏移 → 该开子菜单的位置打不开。本文件的最后两条用例专打这个点，
 * 其余用例是渲染层的回归保护（它们**不能**证伪归一化的缺失，故如实标注）。
 *
 * ⚠️ **本文件不覆盖 `RenderEntry.key` 的透传** —— 已用证伪实验确认：
 * 把 `renderItems` 的 `key: item.key` 改成 `key: undefined`，本文件全绿。
 * 因为子菜单开合读的是 `entry.action.key`（组件对象自身字段），而 `entry.key`
 * 只喂给模板的 `:key="entry.key || index"`（列表 diff）；菜单项是纯静态 `div`，
 * 按 key 复用与按 index 复用在当前实现下**没有可观察差异** → 属「不可观察量」，
 * 不硬造断言假装覆盖。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdContextMenu from "../src/components/feedback/context-menu/context-menu.vue";
import type { ContextMenuItem } from "../src/components/feedback/context-menu/types";

afterEach(() => {
  document.body.innerHTML = "";
});

/**
 * 含分隔线的混合列表：分隔线夹在普通项之间，专门用来暴露索引基准问题。
 *
 * ⚠️ 标注成 `ContextMenuItem[]` 是为了**可读性**，它**不是**编译期保护 ——
 * 根 tsconfig 的 `include` 只有 `["src", "docs/.vitepress/theme"]`，`tests/**` 不在其中；
 * vitest 走 esbuild 转译、同样不做类型检查。所以判别联合被改坏时，
 * 本文件**不会**编译失败 —— 该情形由 `src/**` 的 `vue-tsc` 与 `context-menu.test.ts`
 * 里的负向用例分别兜住。此处只负责运行时行为。
 */
const mixedItems: ContextMenuItem[] = [
  { key: "cut", label: "剪切" },
  { key: "sep-1", separator: true },
  { key: "copy", label: "复制" },
  { key: "sep-2", separator: true },
  { key: "paste", label: "粘贴", disabled: true },
  { key: "file", label: "文件", children: [{ key: "new", label: "新建" }] },
];

function mountMenu() {
  return mount(YdContextMenu, {
    props: { visible: true, items: mixedItems },
    attachTo: document.body,
  });
}

function menuItems() {
  return Array.from(document.body.querySelectorAll(".yd-context-menu__item")) as HTMLElement[];
}

/** ⚠️ 用法上要求菜单已挂载；找不到根元素时直接抛错（而不是静默 no-op 变成假绿）。 */
function keydown(key: string) {
  const menu = document.body.querySelector(".yd-context-menu");
  if (!menu) throw new Error("YdContextMenu root not found in document.body");
  menu.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
}

describe("YdContextMenu renderItems wiring", () => {
  test("分隔线只渲染 .yd-context-menu__separator，不渲染 item 容器", async () => {
    const wrapper = mountMenu();
    await nextTick();

    // 6 条输入里恰有 2 条是分隔线 → 只应有 4 个 item 容器
    expect(menuItems()).toHaveLength(4);
    expect(document.body.querySelectorAll(".yd-context-menu__separator")).toHaveLength(2);

    // 分隔线的 `key` 不应泄漏成一个可渲染的 item
    expect(menuItems().some((el) => el.textContent?.includes("sep-"))).toBe(false);

    wrapper.unmount();
  });

  test("分隔线与 disabled 项都不进 [role=menuitem] 的可聚焦集合", async () => {
    const wrapper = mountMenu();
    await nextTick();

    // `paste` 是 disabled → tabindex="-1"；两条分隔线根本不是 menuitem。
    // 4 个 item 容器中应有 3 个是「可聚焦」（cut / copy / file）。
    const all = Array.from(document.body.querySelectorAll('[role="menuitem"]')) as HTMLElement[];
    expect(all).toHaveLength(4);
    const focusable = all.filter((el) => el.getAttribute("tabindex") !== "-1");
    expect(focusable).toHaveLength(3);

    wrapper.unmount();
  });

  test("子菜单开合靠 action.key 与 activeSubmenuKey 比对", async () => {
    const wrapper = mountMenu();
    await nextTick();

    // ⚠️ 这条**不是**在验证 `RenderEntry.key` 的透传 —— 证伪实验已证明：
    // 把 `renderItems` 里的 `key: item.key` 改成 `key: undefined`，**本文件全绿**。
    // 因为子菜单开合读的是 `entry.action.key`（组件对象自身的字段），
    // 与归一化产物上的 `entry.key` 无关。`entry.key` 只喂给模板的 `:key="entry.key || index"`
    // （列表 diff），本条不覆盖它。旧用例名谎称验证了「key 透传」，已改正。
    const fileEl = menuItems().find((el) => el.textContent?.includes("文件"))!;
    expect(fileEl).toBeTruthy();
    fileEl.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true, cancelable: true }));
    await nextTick();
    expect(document.body.querySelector(".yd-context-menu__submenu")).not.toBeNull();

    wrapper.unmount();
  });

  test("ArrowRight 用归一化后的集合取项 —— 索引不会被分隔线污染", async () => {
    const wrapper = mountMenu();
    await nextTick();

    // ⚠️ 为什么盯 ArrowRight 而不是 ArrowDown 后的 focus：
    // `focusItem()` 会用 DOM 再过滤一遍 `[role=menuitem][tabindex!=-1]`，
    // 所以**即使** `interactableItems` 误含分隔线/disabled 项，
    // 「ArrowDown 落在哪个元素」也看不出区别 → 那样写是假绿。
    // `ArrowRight` 则直接用 `interactableItems[focusedIndex]` 取项并读 `children`：
    // 若集合被分隔线污染，索引会偏移，`file`（唯一带 children 的项）就打不开子菜单。
    //
    // 布局：cut(可交互) / sep / copy(可交互) / sep / paste(disabled) / file(可交互,有 children)
    // 归一化后的可交互集合 = [cut, copy, file]，`file` 在 index 2。
    for (let i = 0; i < 3; i++) {
      keydown("ArrowDown");
      await nextTick();
    }
    keydown("ArrowRight");
    await nextTick();

    expect(document.body.querySelector(".yd-context-menu__submenu")).not.toBeNull();

    wrapper.unmount();
  });

  test("ArrowRight 落在非末项时不开子菜单（索引基准正确的负向对照）", async () => {
    const wrapper = mountMenu();
    await nextTick();

    // 只按 1 次 ArrowDown → 停在 `cut`（无 children）→ ArrowRight 不应打开任何子菜单。
    // 与上一条组成一对：同一条链路，只有索引正确时才「恰好在 file 上打开」。
    keydown("ArrowDown");
    await nextTick();
    keydown("ArrowRight");
    await nextTick();

    expect(document.body.querySelector(".yd-context-menu__submenu")).toBeNull();

    wrapper.unmount();
  });
});
