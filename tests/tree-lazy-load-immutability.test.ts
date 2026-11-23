/**
 * YdTree 懒加载不得改写父组件数据。
 *
 * 原实现 `handleLoadComplete` 用 `props.data.splice(0, len)` + 循环 push 把
 * 懒加载结果写回父数组 —— 父组件 data 快照里凭空多出子节点（Vue 的 props
 * 只读警告不会触发，因为改的是数组内容而非属性引用）。修复后懒加载结果只进
 * 组件内部缓存，由 normalizedData 合并进渲染树。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import { defineComponent, h, ref } from "vue";
import YdTree from "../src/components/data-display/tree/tree.vue";

async function expandRoot(wrapper: ReturnType<typeof mount>) {
  const toggle = wrapper.find(".yd-tree-node__icon--toggle");
  expect(toggle.exists()).toBe(true);
  await toggle.trigger("click");
  await flushPromises();
  // loadMethod 是 async：让微任务与下一个 tick 都落地
  await new Promise((resolve) => setTimeout(resolve, 30));
  await flushPromises();
}

describe("YdTree 懒加载 — 父数据不可变", () => {
  test("展开懒加载节点后父数组保持原样，子节点仍正常渲染", async () => {
    const data = [{ key: "root", title: "Root", isLeaf: false, children: [] as unknown[] }];
    const dataRef = ref(data);
    const snapshot = JSON.stringify(dataRef.value);

    const host = defineComponent({
      setup() {
        return () =>
          h(YdTree, {
            data: dataRef.value,
            loadConfig: {
              loadMethod: async () => [{ key: "child", title: "Child", isLeaf: true }],
            },
          });
      },
    });
    const w = mount(host, { attachTo: document.body });
    await flushPromises();
    await expandRoot(w);

    // ① 功能仍然成立：懒加载子节点必须渲染出来（否则等于把功能改没了）
    expect(w.text()).toContain("Child");
    // ② 父组件持有的数组一字未改
    expect(JSON.stringify(dataRef.value)).toBe(snapshot);
    expect(dataRef.value[0]!.children).toEqual([]);

    w.unmount();
  });

  test("父组件整体替换 data 后，旧懒加载缓存不串到新树", async () => {
    const dataRef = ref([{ key: "root", title: "Root", isLeaf: false, children: [] as unknown[] }]);
    const host = defineComponent({
      setup() {
        return () =>
          h(YdTree, {
            data: dataRef.value,
            loadConfig: {
              loadMethod: async () => [{ key: "child", title: "Child", isLeaf: true }],
            },
          });
      },
    });
    const w = mount(host, { attachTo: document.body });
    await flushPromises();
    await expandRoot(w);
    expect(w.text()).toContain("Child");

    // 同名 key 的全新节点 —— 若缓存未清，旧 child 会凭空挂在它下面
    dataRef.value = [{ key: "root", title: "Fresh Root", isLeaf: false, children: [] }];
    await flushPromises();

    expect(w.text()).toContain("Fresh Root");
    expect(w.text()).not.toContain("Child");

    w.unmount();
  });
});
