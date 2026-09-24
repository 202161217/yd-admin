/**
 * useSyncedProp 测试 — 从 prop 初始化本地 ref 并在 prop 变化时同步，可选 guard 过滤。
 */
import { describe, test, expect } from "vite-plus/test";
import { defineComponent, nextTick } from "vue";
import { mount } from "@vue/test-utils";
import { useSyncedProp } from "../src/composables/use-synced-prop";

function mountHarness(guard?: (val: string) => boolean) {
  const Comp = defineComponent({
    props: { model: { type: String, default: "a" } },
    setup(props) {
      const internal = useSyncedProp(() => props.model, guard);
      return { internal };
    },
    template: `<div>{{ internal }}</div>`,
  });
  return mount(Comp);
}

describe("useSyncedProp", () => {
  test("initializes from the source prop", () => {
    const wrapper = mountHarness();
    expect(wrapper.text()).toBe("a");
  });

  test("stays in sync when the prop changes", async () => {
    const wrapper = mountHarness();
    await wrapper.setProps({ model: "b" });
    await nextTick();
    expect(wrapper.text()).toBe("b");
  });

  test("rejects updates rejected by the guard", async () => {
    const wrapper = mountHarness((val) => val !== "");
    await wrapper.setProps({ model: "" });
    await nextTick();
    expect(wrapper.text()).toBe("a");
    await wrapper.setProps({ model: "c" });
    await nextTick();
    expect(wrapper.text()).toBe("c");
  });

  test("guard accepting undefined does not reject falsy values", async () => {
    const wrapper = mountHarness((val) => val !== undefined);
    await wrapper.setProps({ model: "false" });
    await nextTick();
    expect(wrapper.text()).toBe("false");
  });
});
