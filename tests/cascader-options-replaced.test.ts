import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, h, ref, nextTick } from "vue";
import YdCascader from "../src/components/base/cascader/cascader.vue";

interface Opt {
  value: string;
  label: string;
  children?: Opt[];
}

const OLD: Opt[] = [
  {
    value: "zj",
    label: "浙江",
    children: [
      { value: "hz", label: "杭州" },
      { value: "nb", label: "宁波" },
    ],
  },
  { value: "js", label: "江苏", children: [{ value: "nj", label: "南京" }] },
];
const NEW: Opt[] = [{ value: "gd", label: "广东", children: [{ value: "gz", label: "广州" }] }];

function opts(sel: string): HTMLElement[] {
  return Array.from(document.querySelectorAll(sel));
}

function mountHost(initial: Opt[], model: (string | number)[]) {
  const Host = defineComponent({
    setup() {
      const options = ref<Opt[]>(initial);
      const value = ref<(string | number)[]>(model);
      return { options, value };
    },
    render() {
      const self = this as unknown as { options: Opt[]; value: (string | number)[] };
      return h(YdCascader, {
        options: self.options,
        modelValue: self.value,
        "onUpdate:modelValue": (v: (string | number)[]) => (self.value = v),
      });
    },
  });
  return mount(Host, { attachTo: document.body });
}

describe("YdCascader 替换 options 后的级联列与标签", () => {
  test("换掉 options 后不再渲染已不存在的子列", async () => {
    const w = mountHost(OLD, ["zj", "hz"]);
    await nextTick();
    const input = w.find("input");
    expect((input.element as HTMLInputElement).value).toBe("浙江 / 杭州");

    await input.trigger("click");
    await nextTick();
    await nextTick();
    // 正对照：两列都在，第二列是浙江的子项
    expect(opts(".yd-cascader__panel")).toHaveLength(2);
    expect(opts('[role="option"]').map((e) => e.textContent?.trim())).toEqual([
      "浙江 ›",
      "江苏 ›",
      "杭州",
      "宁波",
    ]);

    (w.vm as unknown as { options: Opt[] }).options = NEW;
    await nextTick();
    await nextTick();

    // 只有根列；旧子列（杭州 / 宁波）必须消失
    expect(opts('[role="option"]').map((e) => e.textContent?.trim())).toEqual(["广东 ›"]);
    expect(opts(".yd-cascader__panel")).toHaveLength(1);

    w.unmount();
    document.body.innerHTML = "";
  });

  test("旧值在新 options 里不存在时，标签回退为原始值而非旧中文名", async () => {
    const w = mountHost(OLD, ["zj", "hz"]);
    await nextTick();
    expect((w.find("input").element as HTMLInputElement).value).toBe("浙江 / 杭州");

    (w.vm as unknown as { options: Opt[] }).options = NEW;
    await nextTick();
    await nextTick();

    const value = (w.find("input").element as HTMLInputElement).value;
    expect(value).not.toBe("浙江 / 杭州");
    expect(value).toBe("zj / hz");

    w.unmount();
    document.body.innerHTML = "";
  });

  test("换掉的 options 里仍存在同值路径时，高亮与标签照常解析", async () => {
    const RELABELED: Opt[] = [
      { value: "zj", label: "浙江省", children: [{ value: "hz", label: "杭州市" }] },
    ];
    const w = mountHost(OLD, ["zj", "hz"]);
    await nextTick();
    (w.vm as unknown as { options: Opt[] }).options = RELABELED;
    await nextTick();
    await nextTick();

    const input = w.find("input");
    expect((input.element as HTMLInputElement).value).toBe("浙江省 / 杭州市");
    await input.trigger("click");
    await nextTick();
    await nextTick();
    expect(opts(".yd-cascader__option--active").map((e) => e.textContent?.trim())).toEqual([
      "浙江省 ›",
      "杭州市",
    ]);

    w.unmount();
    document.body.innerHTML = "";
  });

  test("正对照：options 不变时打开面板仍显示两列高亮", async () => {
    const w = mountHost(OLD, ["zj", "hz"]);
    await nextTick();
    await w.find("input").trigger("click");
    await nextTick();
    await nextTick();
    expect(opts(".yd-cascader__option--active").map((e) => e.textContent?.trim())).toEqual([
      "浙江 ›",
      "杭州",
    ]);
    w.unmount();
    document.body.innerHTML = "";
  });
});
