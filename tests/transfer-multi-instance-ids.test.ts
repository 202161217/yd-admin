import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, h, ref, nextTick } from "vue";
import Transfer from "../src/components/base/transfer/transfer.vue";

const data = [
  { value: "a", label: "A" },
  { value: "b", label: "B" },
  { value: "c", label: "C" },
];

async function settle() {
  await nextTick();
  await new Promise((r) => setTimeout(r, 80));
  await nextTick();
}

function mountTwo() {
  const Host = defineComponent({
    setup() {
      const m1 = ref<string[]>(["a"]);
      const m2 = ref<string[]>(["c"]);
      return () => [
        h(Transfer, {
          modelValue: m1.value,
          data,
          "onUpdate:modelValue": (v: string[]) => (m1.value = v),
          class: "inst-1",
        }),
        h(Transfer, {
          modelValue: m2.value,
          data,
          "onUpdate:modelValue": (v: string[]) => (m2.value = v),
          class: "inst-2",
        }),
      ];
    },
  });
  return mount(Host, { attachTo: document.body });
}

describe("YdTransfer 多实例行 id 唯一性", () => {
  test("两个实例的行 id 不得重复（HTML 要求 id 全局唯一）", async () => {
    const wrapper = mountTwo();
    await settle();

    const [inst1, inst2] = wrapper.findAll(".yd-transfer");
    const ids1 = inst1
      .findAll(".yd-transfer__item")
      .map((r) => r.attributes("id"))
      .filter((x): x is string => !!x);
    const ids2 = inst2
      .findAll(".yd-transfer__item")
      .map((r) => r.attributes("id"))
      .filter((x): x is string => !!x);

    expect(ids1.length).toBeGreaterThan(0);
    expect(ids2.length).toBe(ids1.length);
    expect(ids1.filter((x) => ids2.includes(x))).toEqual([]);

    wrapper.unmount();
  });

  test("第二个实例的键盘导航把焦点留在自己内部", async () => {
    const wrapper = mountTwo();
    await settle();

    const inst2 = wrapper.findAll(".yd-transfer")[1];
    const body2 = inst2.findAll(".yd-transfer__panel-body")[0];
    await body2.trigger("keydown", { key: "ArrowDown" });
    await settle();

    const active = document.activeElement as HTMLElement | null;
    expect(active).not.toBeNull();
    expect(active?.closest(".inst-2")).not.toBeNull();
    expect(active?.closest(".inst-1")).toBeNull();
    expect(active?.classList.contains("yd-transfer__item")).toBe(true);

    wrapper.unmount();
  });

  test("正对照：单实例下 ArrowDown 聚焦到第一行", async () => {
    const Host = defineComponent({
      setup() {
        const m = ref<string[]>(["a"]);
        return () =>
          h(Transfer, {
            modelValue: m.value,
            data,
            "onUpdate:modelValue": (v: string[]) => (m.value = v),
            class: "inst-1",
          });
      },
    });
    const wrapper = mount(Host, { attachTo: document.body });
    await settle();

    const body = wrapper.find(".yd-transfer__panel-body");
    await body.trigger("keydown", { key: "ArrowDown" });
    await settle();

    const active = document.activeElement as HTMLElement | null;
    expect(active?.classList.contains("yd-transfer__item")).toBe(true);
    expect(active?.closest(".inst-1")).not.toBeNull();

    wrapper.unmount();
  });

  test("正对照：End 键跳到最后一个可见行", async () => {
    const Host = defineComponent({
      setup() {
        const m = ref<string[]>([]);
        return () =>
          h(Transfer, {
            modelValue: m.value,
            data,
            "onUpdate:modelValue": (v: string[]) => (m.value = v),
          });
      },
    });
    const wrapper = mount(Host, { attachTo: document.body });
    await settle();

    const body = wrapper.find(".yd-transfer__panel-body");
    await body.trigger("keydown", { key: "End" });
    await settle();

    const rows = wrapper.findAll(".yd-transfer__panel-body")[0].findAll(".yd-transfer__item");
    const lastId = rows[rows.length - 1]?.attributes("id");
    expect(lastId).toBeTruthy();
    expect((document.activeElement as HTMLElement | null)?.id).toBe(lastId);

    wrapper.unmount();
  });
});
