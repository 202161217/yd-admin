/**
 * YdTreeSelect 实例方法对齐测试。
 *
 * 与 `YdSelect` 的关系：两者在文档里同属「选择器」，消费者从 `<YdSelect>` 换成
 * `<YdTreeSelect>` 时，`ref.value.focus()` / `getValue()` / `open()` 这类程序化控制
 * 是同一套预期。`YdSelect` 暴露 6 个方法且文档已写明；`YdTreeSelect` 此前
 * **一个都没暴露** —— 调用点拿到 `undefined`，`ref.value.focus()` 抛
 * `TypeError: ref.value.focus is not a function`，而 `vue-tsc` 不报错
 * （模板 ref 默认是 `any` 或宽泛的组件实例类型）。
 *
 * 判据：每个方法都必须能在**真实调用后**观察到对应的可测量状态变化，
 * 而不是只断言 `typeof vm.focus === "function"` —— 后者对空函数也成立。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, h, nextTick, ref } from "vue";
import YdTreeSelect from "../src/components/base/tree-select/tree-select.vue";
import type { TreeNode } from "../src/composables/use-tree-data";

const treeData: TreeNode[] = [
  {
    key: "parent1",
    title: "Parent 1",
    children: [
      { key: "child1", title: "Child 1" },
      { key: "child2", title: "Child 2" },
    ],
  },
  { key: "root2", title: "Root 2" },
];

interface TreeSelectExposed {
  focus: () => void;
  blur: () => void;
  getValue: () => unknown;
  getLabel: () => string;
  open: () => void;
  close: () => void;
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdTreeSelect 实例方法（与 YdSelect 对齐）", () => {
  test("暴露 focus / blur / getValue / getLabel / open / close 六个方法", () => {
    const wrapper = mount(YdTreeSelect, {
      props: { treeData, modelValue: "child1" },
      attachTo: document.body,
    });
    const vm = wrapper.vm as unknown as TreeSelectExposed;

    for (const name of ["focus", "blur", "getValue", "getLabel", "open", "close"] as const) {
      expect(typeof vm[name], `缺少实例方法 ${name}`).toBe("function");
    }
    wrapper.unmount();
  });

  test("getValue 返回当前 modelValue，getLabel 返回选中节点标题", () => {
    const wrapper = mount(YdTreeSelect, {
      props: { treeData, modelValue: "child2" },
      attachTo: document.body,
    });
    const vm = wrapper.vm as unknown as TreeSelectExposed;

    expect(vm.getValue()).toBe("child2");
    expect(vm.getLabel()).toBe("Child 2");
    wrapper.unmount();
  });

  test("多选时 getValue 返回数组，getLabel 返回拼接文案", () => {
    const wrapper = mount(YdTreeSelect, {
      props: { treeData, modelValue: ["child1", "root2"], multiple: true },
      attachTo: document.body,
    });
    const vm = wrapper.vm as unknown as TreeSelectExposed;

    expect(vm.getValue()).toEqual(["child1", "root2"]);
    expect(vm.getLabel()).toBe("Child 1, Root 2");
    wrapper.unmount();
  });

  test("open 展开下拉，close 收起下拉", async () => {
    const wrapper = mount(YdTreeSelect, {
      props: { treeData, modelValue: "" },
      attachTo: document.body,
    });
    const vm = wrapper.vm as unknown as TreeSelectExposed;

    vm.open();
    await nextTick();
    const panel = document.querySelector('[role="tree"], [role="listbox"]');
    expect(panel, "open() 后应渲染下拉面板").not.toBeNull();

    vm.close();
    await nextTick();
    expect(document.querySelector('[role="tree"], [role="listbox"]')).toBeNull();
    wrapper.unmount();
  });

  test("focus 让内部输入获得焦点，blur 移走焦点", async () => {
    const wrapper = mount(YdTreeSelect, {
      props: { treeData, modelValue: "", filterable: true },
      attachTo: document.body,
    });
    const vm = wrapper.vm as unknown as TreeSelectExposed;
    const input = wrapper.find("input").element as HTMLInputElement;

    vm.focus();
    await nextTick();
    expect(document.activeElement).toBe(input);

    vm.blur();
    await nextTick();
    expect(document.activeElement).not.toBe(input);
    wrapper.unmount();
  });

  test("通过模板 ref 调用同样可用（消费者实际用法）", async () => {
    const treeRef = ref<TreeSelectExposed | null>(null);
    const Host = defineComponent({
      setup() {
        return () =>
          h(YdTreeSelect, {
            ref: treeRef,
            treeData,
            modelValue: "root2",
          });
      },
    });
    const wrapper = mount(Host, { attachTo: document.body });
    await nextTick();

    expect(treeRef.value).not.toBeNull();
    expect(treeRef.value!.getLabel()).toBe("Root 2");
    wrapper.unmount();
  });
});
