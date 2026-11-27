/**
 * 异步子项缓存的失效键 —— 缓存值由 `item.children` 这个 loader 决定，
 * 却只用 `item.key` 做索引。
 *
 * 消费者最常见的形态是**替换 `items`**（权限刷新、切换菜单、后端重新下发），
 * 同 key 的父项换成另一个 loader。只按 key 命中时：新 loader 一次都不会被调用，
 * DOM 永远停在旧子项 —— 无报错、无警告、无 loading 指示，看起来「菜单就是这样」。
 *
 * ⚠️ 断言必须落在**渲染出的文本**与**loader 的调用次数**上：缺陷版下
 * `getItemChildren` 返回的是旧数组，`hasChildren` 仍为 true，菜单结构完全正常。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import { ref, nextTick } from "vue";
import YdMenu from "../src/components/navigation/menu/menu.vue";
import { useMenuInteractive } from "../src/composables/use-menu-interactive";
import type { MenuItem } from "../src/composables/use-menu-interactive";

function setupComposable(itemsRef: { value: MenuItem[] }) {
  return useMenuInteractive(
    {
      mode: "vertical",
      collapsed: false,
      waterfall: false,
      router: false,
      popupAlign: "trigger",
      keyboardNavigation: false,
    } as never,
    (() => {}) as never,
    (c: string) => `yd-menu__${c}`,
    () => itemsRef.value,
  );
}

const loaderA = () => vi.fn(async () => [{ label: "旧子项", key: "old-a" }] as MenuItem[]);
const loaderB = () => vi.fn(async () => [{ label: "新子项", key: "new-a" }] as MenuItem[]);

describe("异步子项缓存：同 key 换 loader 必须失效", () => {
  test("getItemChildren 不再返回旧 loader 的缓存", async () => {
    const a = loaderA();
    const b = loaderB();
    const items = ref<MenuItem[]>([{ label: "父", key: "p1", children: a }]);
    const api = setupComposable(items);

    await api.resolveAsyncChildren(items.value[0]!);
    expect(api.getItemChildren(items.value[0]!)[0]!.key).toBe("old-a");

    items.value = [{ label: "父", key: "p1", children: b }];
    await nextTick();

    // 新 loader 尚未解析 ⇒ 立即返回空（不得展示旧子项）
    expect(api.getItemChildren(items.value[0]!)).toEqual([]);

    await api.resolveAsyncChildren(items.value[0]!);
    expect(b).toHaveBeenCalledTimes(1);
    expect(api.getItemChildren(items.value[0]!)[0]!.key).toBe("new-a");
  });

  test("ensureChildrenLoaded 在换 loader 后会重新发起（旧实现因缓存命中而跳过）", async () => {
    const a = loaderA();
    const b = loaderB();
    const items = ref<MenuItem[]>([{ label: "父", key: "p1", children: a }]);
    const api = setupComposable(items);

    api.ensureChildrenLoaded(items.value[0]!);
    await flushPromises();
    expect(a).toHaveBeenCalledTimes(1);

    items.value = [{ label: "父", key: "p1", children: b }];
    await nextTick();
    api.ensureChildrenLoaded(items.value[0]!);
    await flushPromises();

    expect(b).toHaveBeenCalledTimes(1);
    expect(api.getItemChildren(items.value[0]!)[0]!.key).toBe("new-a");
  });

  test("同一 loader 的缓存仍然生效（不得变成每次都重新请求）", async () => {
    const a = loaderA();
    const items = ref<MenuItem[]>([{ label: "父", key: "p1", children: a }]);
    const api = setupComposable(items);

    api.ensureChildrenLoaded(items.value[0]!);
    await flushPromises();
    api.ensureChildrenLoaded(items.value[0]!);
    await flushPromises();
    await api.resolveAsyncChildren(items.value[0]!);

    expect(a).toHaveBeenCalledTimes(1);
    expect(api.getItemChildren(items.value[0]!)[0]!.key).toBe("old-a");
  });

  test("解析中换了 loader：迟到结果必须丢弃，且新 loader 的结果最终生效", async () => {
    let resolveA: (v: MenuItem[]) => void = () => {};
    const aSlow = vi.fn(
      () =>
        new Promise<MenuItem[]>((resolve) => {
          resolveA = resolve;
        }),
    );
    const b = loaderB();
    const items = ref<MenuItem[]>([{ label: "父", key: "p1", children: aSlow }]);
    const api = setupComposable(items);

    // A 在飞
    void api.resolveAsyncChildren(items.value[0]!);
    expect(api.asyncChildrenLoading.value["p1"]).toBe(true);

    // 换成 B 并发起
    items.value = [{ label: "父", key: "p1", children: b }];
    await nextTick();
    void api.resolveAsyncChildren(items.value[0]!);
    await flushPromises();

    // A 迟到
    resolveA([{ label: "旧子项", key: "old-a" }]);
    await flushPromises();

    expect(api.getItemChildren(items.value[0]!)[0]!.key).toBe("new-a");
    expect(api.asyncChildrenLoading.value["p1"]).toBe(false);
  });

  test("迟到的**失败**也不得写入缓存（不得把新 loader 的结果替换成空）", async () => {
    let rejectA: (e: Error) => void = () => {};
    const aSlow = vi.fn(
      () =>
        new Promise<MenuItem[]>((_resolve, reject) => {
          rejectA = reject;
        }),
    );
    const b = loaderB();
    const items = ref<MenuItem[]>([{ label: "父", key: "p1", children: aSlow }]);
    const api = setupComposable(items);

    void api.resolveAsyncChildren(items.value[0]!);
    items.value = [{ label: "父", key: "p1", children: b }];
    await nextTick();
    void api.resolveAsyncChildren(items.value[0]!);
    await flushPromises();

    rejectA(new Error("network"));
    await flushPromises();

    expect(api.getItemChildren(items.value[0]!)[0]!.key).toBe("new-a");
  });

  test("组件级：替换 items 后展开渲染新子项、不残留旧子项", async () => {
    const a = loaderA();
    const b = loaderB();
    const wrapper = mount(YdMenu, {
      props: { items: [{ label: "父", key: "p1", children: a }] },
    });
    await nextTick();

    const title = () => wrapper.find('[data-menu-key="p1"] .yd-menu__submenu-title');
    await title().trigger("click");
    await flushPromises();
    expect(wrapper.text()).toContain("旧子项");

    await wrapper.setProps({ items: [{ label: "父", key: "p1", children: b }] });
    await nextTick();
    // 收起再展开
    await title().trigger("click");
    await nextTick();
    await title().trigger("click");
    await flushPromises();

    expect(b).toHaveBeenCalledTimes(1);
    expect(wrapper.text()).toContain("新子项");
    expect(wrapper.text()).not.toContain("旧子项");
  });

  test("组件级正对照：不替换 items 时 loader 只被调用一次", async () => {
    const a = loaderA();
    const wrapper = mount(YdMenu, {
      props: { items: [{ label: "父", key: "p1", children: a }] },
    });
    await nextTick();

    const title = () => wrapper.find('[data-menu-key="p1"] .yd-menu__submenu-title');
    await title().trigger("click");
    await flushPromises();
    await title().trigger("click");
    await nextTick();
    await title().trigger("click");
    await flushPromises();

    expect(a).toHaveBeenCalledTimes(1);
    expect(wrapper.text()).toContain("旧子项");
  });
});
