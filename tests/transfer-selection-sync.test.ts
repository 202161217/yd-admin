import { describe, test, expect } from "vite-plus/test";
import { mount, type VueWrapper } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTransfer from "../src/components/base/transfer/transfer.vue";

/**
 * 内部选中集合必须跟随外部 `modelValue` 收敛。
 *
 * `sourceSelected` / `targetSelected` 是内部态，`modelValue` 是外部态；消费者在受控用法下
 * 可以随时改写后者。旧实现从不裁剪前者，于是「已移走的条目」仍留在选中集合里：
 * 面板计数虚高、点「移入」把同一个值 emit 两次（实测 `["b","b"]`）。
 */
function mountTransfer(modelValue: (string | number)[] = []) {
  return mount(YdTransfer, {
    props: {
      data: [
        { value: "a", label: "Alpha" },
        { value: "b", label: "Beta" },
        { value: "c", label: "Gamma" },
      ],
      modelValue,
    },
    attachTo: document.body,
  });
}

function counts(wrapper: VueWrapper) {
  return wrapper.findAll(".yd-transfer__panel-count").map((n) => n.text());
}

function moveButtons(wrapper: VueWrapper) {
  return wrapper.findAll(".yd-transfer__actions button");
}

describe("transfer 内部选中集合跟随外部 modelValue 收敛", () => {
  test("外部把已选条目移走后，面板计数不虚高", async () => {
    const wrapper = mountTransfer([]);
    const sourceItems = wrapper.findAll(".yd-transfer__panel")[0]!.findAll(".yd-transfer__item");
    expect(sourceItems.length).toBe(3);

    await sourceItems[1]!.trigger("click");
    await nextTick();
    expect(counts(wrapper)[0]).toBe("1/3");

    // 消费者程序化把 b 移入右侧（受控用法下这是完全合法的外部改写）
    await wrapper.setProps({ modelValue: ["b"] });
    await nextTick();

    const c = counts(wrapper);
    expect(c[0]).toBe("0/2");
    expect(c[1]).toBe("0/1");
    wrapper.unmount();
  });

  test("外部移走后「移入」按钮不可点，不再 emit 重复值", async () => {
    const wrapper = mountTransfer([]);
    const sourceItems = wrapper.findAll(".yd-transfer__panel")[0]!.findAll(".yd-transfer__item");
    await sourceItems[1]!.trigger("click");
    await nextTick();

    await wrapper.setProps({ modelValue: ["b"] });
    await nextTick();

    // 缺陷版下这里仍可点，且 emit 出 ["b","b"]（同一个值两份，v-for :key 随之重复）
    expect(moveButtons(wrapper)[0]!.attributes("disabled")).toBeDefined();
    await moveButtons(wrapper)[0]!.trigger("click");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeUndefined();
    wrapper.unmount();
  });

  test("外部移回左侧后，该条目不应仍是选中态", async () => {
    const wrapper = mountTransfer(["b"]);
    await nextTick();
    // b 在右侧；把它移回左侧（外部改写），内部不应继承「曾选中」
    await wrapper.setProps({ modelValue: [] });
    await nextTick();

    const sourceItems = wrapper.findAll(".yd-transfer__panel")[0]!.findAll(".yd-transfer__item");
    expect(sourceItems.length).toBe(3);
    expect(sourceItems[1]!.classes()).not.toContain("yd-transfer__item--selected");
    expect(counts(wrapper)[0]).toBe("0/3");
    wrapper.unmount();
  });

  test("target 侧同源：外部把条目移回左侧后计数不虚高", async () => {
    const wrapper = mountTransfer(["b"]);
    await nextTick();

    const targetItems = wrapper.findAll(".yd-transfer__panel")[1]!.findAll(".yd-transfer__item");
    expect(targetItems.length).toBe(1);
    await targetItems[0]!.trigger("click");
    await nextTick();
    expect(counts(wrapper)[1]).toBe("1/1");

    await wrapper.setProps({ modelValue: [] });
    await nextTick();

    const c = counts(wrapper);
    expect(c[0]).toBe("0/3");
    expect(c[1]).toBe("0/0");
    wrapper.unmount();
  });

  test("正向对照：正常选中后点「移入」仍 emit 恰好一次正确值", async () => {
    const wrapper = mountTransfer([]);
    const sourceItems = wrapper.findAll(".yd-transfer__panel")[0]!.findAll(".yd-transfer__item");
    await sourceItems[1]!.trigger("click");
    await nextTick();

    await moveButtons(wrapper)[0]!.trigger("click");
    await nextTick();

    const emitted = wrapper.emitted("update:modelValue");
    expect(emitted).toHaveLength(1);
    expect(emitted![0]![0]).toEqual(["b"]);
    wrapper.unmount();
  });

  test("正向对照：多选移入保持原有顺序，不因裁剪丢项", async () => {
    const wrapper = mountTransfer([]);
    const sourceItems = wrapper.findAll(".yd-transfer__panel")[0]!.findAll(".yd-transfer__item");
    await sourceItems[0]!.trigger("click");
    await sourceItems[2]!.trigger("click");
    await nextTick();
    expect(counts(wrapper)[0]).toBe("2/3");

    await moveButtons(wrapper)[0]!.trigger("click");
    await nextTick();

    expect(wrapper.emitted("update:modelValue")![0]![0]).toEqual(["a", "c"]);
    wrapper.unmount();
  });
});
