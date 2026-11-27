import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, h, ref, nextTick } from "vue";
import YdMention from "../src/components/base/mention/mention.vue";

interface Opt {
  value: string;
  label: string;
}

const MANY: Opt[] = ["a1", "a2", "a3", "a4", "a5"].map((v) => ({ value: v, label: v }));
const FEW: Opt[] = [{ value: "a1", label: "a1" }];

function mountHost(initial: Opt[]) {
  const Host = defineComponent({
    setup() {
      const options = ref<Opt[]>(initial);
      const model = ref("");
      return { options, model };
    },
    render() {
      const self = this as unknown as { options: Opt[]; model: string };
      return h(YdMention, {
        options: self.options,
        modelValue: self.model,
        "onUpdate:modelValue": (v: string) => (self.model = v),
      });
    },
  });
  return mount(Host, { attachTo: document.body });
}

describe("YdMention 候选集缩短后的高亮与回车", () => {
  test("options 缩短后高亮夹回有效范围，回车不再抛错", async () => {
    const w = mountHost(MANY);
    await nextTick();
    const input = w.find("input");
    await input.setValue("@");
    await nextTick();
    expect(w.findAll('[role="option"]')).toHaveLength(5);

    // 正对照：键盘下移 3 次，高亮落到第 4 项
    for (let i = 0; i < 3; i++) {
      await input.trigger("keydown", { key: "ArrowDown" });
      await nextTick();
    }
    const highlighted = w
      .findAll('[role="option"]')
      .findIndex((o) => o.attributes("aria-selected") === "true");
    expect(highlighted).toBe(3);
    expect(input.attributes("aria-activedescendant")).toBeTruthy();

    // 消费者在 @search 之后异步回填，候选只剩 1 条
    (w.vm as unknown as { options: Opt[] }).options = FEW;
    await nextTick();
    await nextTick();

    const opts = w.findAll('[role="option"]');
    expect(opts).toHaveLength(1);
    // 高亮必须落在唯一一项上，而不是越界后「无高亮」
    expect(opts[0]!.attributes("aria-selected")).toBe("true");
    const ad = input.attributes("aria-activedescendant");
    expect(ad).toBeTruthy();
    expect(document.getElementById(ad!)).not.toBeNull();

    // 回车选中有效项（缺陷版此处抛 TypeError: reading 'value'）
    await input.trigger("keydown", { key: "Enter" });
    await nextTick();
    expect((w.vm as unknown as { model: string }).model).toBe("@a1 ");

    w.unmount();
    document.body.innerHTML = "";
  });

  test("正对照：候选集不变时方向键循环照常工作", async () => {
    const w = mountHost(MANY);
    await nextTick();
    const input = w.find("input");
    await input.setValue("@");
    await nextTick();

    await input.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    expect(w.findAll('[role="option"]')[1]!.attributes("aria-selected")).toBe("true");

    await input.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    expect(w.findAll('[role="option"]')[2]!.attributes("aria-selected")).toBe("true");

    await input.trigger("keydown", { key: "ArrowUp" });
    await nextTick();
    expect(w.findAll('[role="option"]')[1]!.attributes("aria-selected")).toBe("true");

    w.unmount();
    document.body.innerHTML = "";
  });

  test("候选集清空时没有悬空高亮，回车不改写输入", async () => {
    const w = mountHost(MANY);
    await nextTick();
    const input = w.find("input");
    await input.setValue("@");
    await nextTick();
    for (let i = 0; i < 3; i++) {
      await input.trigger("keydown", { key: "ArrowDown" });
      await nextTick();
    }

    (w.vm as unknown as { options: Opt[] }).options = [];
    await nextTick();
    await nextTick();

    // 无候选时下拉只剩「无匹配项」提示：不得有任何 option 被标为选中，
    // 也不得留下指向已消失 option 的 aria-activedescendant
    expect(w.findAll('[role="option"]')).toHaveLength(0);
    expect(input.attributes("aria-activedescendant")).toBeUndefined();

    const before = (w.vm as unknown as { model: string }).model;
    await input.trigger("keydown", { key: "Enter" });
    await nextTick();
    expect((w.vm as unknown as { model: string }).model).toBe(before);

    w.unmount();
    document.body.innerHTML = "";
  });
});
