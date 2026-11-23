/**
 * 树搜索的响应性（第九十三轮）。
 *
 * ## 缺陷一：`treeContext` 被当成快照
 *
 * `tree-node.ts` 里写的是 `const ctx = props.treeContext;` —— 在 setup 执行期
 * 取一次值，之后**永远不再读 props**。而父组件 `tree.vue` 的 `_treeContext`
 * 是 `computed(markRaw({...}))`：每次依赖变化都造一个**新对象**。
 * 两者相加的结果是：node 内部所有 `ctx.X` 读到的都是**首次渲染那一刻**的值。
 *
 * `markRaw` 让情况更糟 —— 即使有人改成 `computed(() => props.treeContext)`，
 * 对象的内部字段也不是响应式的；必须读 `props.treeContext.searchValue` 本身。
 *
 * 用户可见后果：搜索框输入后**高亮永远不出现**（`ctx.searchValue` 恒为挂载时的值），
 * 而祖先自动展开却正常工作（那段在 `tree.vue` 里读 `props.searchValue`）——
 * 于是「树展开了但一个匹配都不高亮」，看起来像搜索坏了。同类字段
 * （`showLine` / `draggable` / `indent` / `loadingText` / `renderMode`）一旦在
 * 父层变化同样静默失效，只是这几个极少在运行期改。
 *
 * ## 缺陷二：搜索缓存键只有搜索词
 *
 * 缓存是 `Map<query, Set<key>>`。同一实例更换 `data` 而查询词不变时命中旧 Set，
 * 新树里匹配的键不会被展开 / 高亮。真实场景：全局搜索词驱动页面上的多棵树、
 * 或切换数据源（重新拉取）后查询词保持。
 *
 * ## 缺陷三：`watch(searchValue)` 缺 `immediate`
 *
 * 挂载时就带搜索词（深链接、搜索页刷新后恢复状态）不会自动展开祖先，
 * 用户看到一棵全折叠的树 —— 必须手动改一次搜索词才生效。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTree from "../src/components/data-display/tree/tree.vue";
import type { TreeNodeType } from "../src/components/data-display/tree/tree-node";

const treeA: TreeNodeType[] = [
  {
    key: "a-root",
    title: "Alpha Root",
    children: [{ key: "a-child", title: "Target Node" }],
  },
];

const treeB: TreeNodeType[] = [
  {
    key: "b-root",
    title: "Beta Root",
    children: [{ key: "b-child", title: "Target Node" }],
  },
];

describe("YdTree — 搜索响应性", () => {
  let wrapper: ReturnType<typeof mount> | undefined;

  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    document.body.innerHTML = "";
  });

  /** 匹配片段渲染为 `<mark class="yd-tree-node__title-highlight">` */
  function highlightedTexts(): string[] {
    return Array.from(document.querySelectorAll<HTMLElement>(".yd-tree-node__title-highlight")).map(
      (el) => el.textContent ?? "",
    );
  }

  test("输入搜索词后高亮出现（ctx 快照回归）", async () => {
    wrapper = mount(YdTree, {
      props: { data: treeA, searchValue: "" },
      attachTo: document.body,
    });
    await nextTick();
    expect(highlightedTexts()).toEqual([]);

    await wrapper.setProps({ searchValue: "target" });
    await nextTick();
    await nextTick();

    // 缺陷一：旧实现恒为空数组（ctx.searchValue 永远停在 ""）
    expect(highlightedTexts()).toEqual(["Target"]);
  });

  test("清空搜索词后高亮消失（负向对照）", async () => {
    wrapper = mount(YdTree, {
      props: { data: treeA, searchValue: "" },
      attachTo: document.body,
    });
    await nextTick();
    await wrapper.setProps({ searchValue: "target" });
    await nextTick();
    await nextTick();
    expect(highlightedTexts().length).toBeGreaterThan(0);

    await wrapper.setProps({ searchValue: "" });
    await nextTick();
    expect(highlightedTexts()).toEqual([]);
  });

  test("更换 data 后同一搜索词重新计算（缓存键回归）", async () => {
    wrapper = mount(YdTree, {
      props: { data: treeA, searchValue: "" },
      attachTo: document.body,
    });
    await nextTick();
    await wrapper.setProps({ searchValue: "target" });
    await nextTick();
    await nextTick();
    expect(wrapper.vm.getExpandedKeys()).toContain("a-root");

    await wrapper.setProps({ data: treeB });
    await nextTick();
    await nextTick();

    // 缺陷二：旧实现命中 query-only 缓存 → 第二棵树既不展开也无高亮
    expect(wrapper.vm.getExpandedKeys()).toContain("b-root");
  });

  test("挂载时就带搜索词自动展开祖先（immediate 回归）", async () => {
    wrapper = mount(YdTree, {
      props: { data: treeA, searchValue: "target" },
      attachTo: document.body,
    });
    await nextTick();
    await nextTick();

    // 缺陷三：旧实现 watch 无 immediate → 全折叠
    expect(wrapper.vm.getExpandedKeys()).toContain("a-root");
    expect(highlightedTexts()).toEqual(["Target"]);
  });
});
