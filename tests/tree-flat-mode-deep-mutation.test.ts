/**
 * YdTree 扁平模式（虚拟滚动 / renderMode: 'flat'）与递归模式必须对同一份
 * `data` 的原地深层修改保持一致。
 *
 * 缺陷背景：`useTreeVirtual` 的 `flatNodes` 有一条快速补丁路径，它只处理
 * 「展开集合变化」，输出行对象是 `{...node}` 展开的普通对象。原地修改子节点
 * （改标题、向已展开节点 push 新子节点）既不触发重算、也命中不了正确的数据，
 * DOM 完全不变 —— 而同一份数据在递归模式下会立即更新。虚拟滚动只是渲染优化，
 * 不该改变数据更新的语义。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, h, nextTick, ref } from "vue";
import Tree from "../src/components/data-display/tree/tree.vue";

const FLAT_PROPS = { virtualConfig: { enabled: true, height: 4000, rowHeight: 32 } };

function makeHost(virtual: boolean) {
  const dataRef = ref([{ key: "r", title: "R", children: [{ key: "c", title: "C" }] }]);
  const host = defineComponent({
    setup() {
      return () =>
        h(Tree, {
          data: dataRef.value,
          ...(virtual ? FLAT_PROPS : {}),
        });
    },
  });
  return { dataRef, host };
}

async function clickToggle(w: ReturnType<typeof mount>, key: string) {
  const row = Array.from(w.element.querySelectorAll("[data-node-key]")).find(
    (el) => (el as HTMLElement).dataset.nodeKey === key,
  );
  const tg = row?.querySelector(".yd-tree-node__icon--toggle") as HTMLElement | undefined;
  expect(tg, `toggle for ${key}`).toBeTruthy();
  tg!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  await nextTick();
  await nextTick();
}

describe("YdTree 扁平模式 — 原地深层修改必须反映到 DOM", () => {
  test("改根节点标题（未展开、快速路径未启用）", async () => {
    const { dataRef, host } = makeHost(true);
    const w = mount(host, { attachTo: document.body });
    await nextTick();
    expect(w.text()).toContain("R");

    dataRef.value[0]!.title = "R-mutated";
    await nextTick();
    await nextTick();

    expect(w.text()).toContain("R-mutated");
    w.unmount();
  });

  test("改子节点标题（根已展开、快速路径处于活跃态）", async () => {
    const { dataRef, host } = makeHost(true);
    const w = mount(host, { attachTo: document.body });
    await nextTick();
    await clickToggle(w, "r");
    expect(w.text()).toContain("C");

    dataRef.value[0]!.children[0]!.title = "C-mutated";
    await nextTick();
    await nextTick();

    expect(w.text()).toContain("C-mutated");
    w.unmount();
  });

  test("向已展开节点原地 push 新子节点", async () => {
    const { dataRef, host } = makeHost(true);
    const w = mount(host, { attachTo: document.body });
    await nextTick();
    await clickToggle(w, "r");
    expect(w.text()).toContain("C");

    dataRef.value[0]!.children.push({ key: "d", title: "D" });
    await nextTick();
    await nextTick();

    expect(w.text()).toContain("D");
    w.unmount();
  });

  test("对照：递归模式同样看到上述两种原地修改", async () => {
    const { dataRef, host } = makeHost(false);
    const w = mount(host, { attachTo: document.body });
    await nextTick();
    await clickToggle(w, "r");

    dataRef.value[0]!.children[0]!.title = "C-mutated";
    dataRef.value[0]!.children.push({ key: "d", title: "D" });
    await nextTick();
    await nextTick();

    expect(w.text()).toContain("C-mutated");
    expect(w.text()).toContain("D");
    w.unmount();
  });

  test("深层修改不会破坏展开态与折叠行为", async () => {
    const { dataRef, host } = makeHost(true);
    const w = mount(host, { attachTo: document.body });
    await nextTick();
    await clickToggle(w, "r");
    expect(w.text()).toContain("C");

    dataRef.value[0]!.title = "R2";
    await nextTick();
    await nextTick();
    expect(w.text()).toContain("C");

    // 折叠仍然有效：子节点消失、根仍在
    await clickToggle(w, "r");
    expect(w.text()).toContain("R2");
    expect(w.element.querySelector('[data-node-key="c"]')).toBeNull();
    w.unmount();
  });
});
