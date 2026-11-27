import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdSelect from "../src/components/base/select/select.vue";
import YdTreeSelect from "../src/components/base/tree-select/tree-select.vue";

/**
 * `role="combobox"` 承诺「这是一个可展开的控件」：读屏靠 `aria-controls` 找到
 * 展开后的 `role="listbox"` / `role="tree"` 容器，再靠 `aria-activedescendant`
 * 得知高亮项。`select` 此前两处分支都缺 `aria-controls`，且 listbox 节点**没有 id**
 * —— 即使补属性也无处可指；`tree-select` 的可过滤输入分支漏了 `aria-controls` 与
 * `aria-activedescendant`，而同一文件的 v-else 分支两者都有（同族不一致即缺口位置）。
 *
 * 断言口径：属性值必须能命中**真实存在的** DOM 节点，不能只断言「属性非空」。
 */

const options = [
  { label: "Apple", value: "a" },
  { label: "Banana", value: "b" },
];

const treeData = [
  { key: "1", label: "Node A" },
  { key: "2", label: "Node B" },
];

async function settle(times = 4) {
  for (let i = 0; i < times; i++) await nextTick();
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdSelect combobox → listbox wiring", () => {
  test("可过滤输入：展开后 aria-controls 指向真实 listbox", async () => {
    const wrapper = mount(YdSelect, {
      props: { modelValue: "", options, filterable: true },
      attachTo: document.body,
    });
    const input = wrapper.find("input");
    expect(input.attributes("aria-controls")).toBeUndefined();

    await input.trigger("click");
    await settle();

    expect(input.attributes("aria-expanded")).toBe("true");
    const controlsId = input.attributes("aria-controls");
    expect(controlsId).toBeTruthy();
    const listbox = document.getElementById(controlsId!);
    expect(listbox).not.toBeNull();
    expect(listbox!.getAttribute("role")).toBe("listbox");
    // 反向对照：整个文档里只有这一个 listbox，避免「随便命中了别的节点」
    expect(document.querySelectorAll('[role="listbox"]').length).toBe(1);

    wrapper.unmount();
  });

  test("非可过滤展示态：aria-controls 同样指向真实 listbox", async () => {
    const wrapper = mount(YdSelect, {
      props: { modelValue: "", options },
      attachTo: document.body,
    });
    const display = wrapper.find('[role="combobox"]');
    expect(display.attributes("aria-controls")).toBeUndefined();

    await display.trigger("keydown", { key: "ArrowDown" });
    await settle();

    expect(display.attributes("aria-expanded")).toBe("true");
    const controlsId = display.attributes("aria-controls");
    expect(controlsId).toBeTruthy();
    expect(document.getElementById(controlsId!)?.getAttribute("role")).toBe("listbox");

    wrapper.unmount();
  });

  test("搜索无结果时不留悬空 aria-controls（与 listbox 渲染同源）", async () => {
    const wrapper = mount(YdSelect, {
      props: { modelValue: "", options, filterable: true },
      attachTo: document.body,
    });
    const input = wrapper.find("input");
    await input.trigger("click");
    await settle();

    const openId = input.attributes("aria-controls");
    expect(document.getElementById(openId!)).not.toBeNull();

    await input.setValue("zzz-no-match");
    await settle();

    // 空结果分支渲染的是 .yd-select__empty，listbox 已卸载
    expect(document.querySelectorAll('[role="listbox"]').length).toBe(0);
    expect(input.attributes("aria-controls")).toBeUndefined();

    wrapper.unmount();
  });

  test("可过滤输入声明 aria-autocomplete=list", async () => {
    const wrapper = mount(YdSelect, {
      props: { modelValue: "", options, filterable: true },
      attachTo: document.body,
    });
    expect(wrapper.find("input").attributes("aria-autocomplete")).toBe("list");
    wrapper.unmount();
  });
});

describe("YdTreeSelect combobox → tree wiring", () => {
  test("可过滤输入：展开后 aria-controls 指向真实 tree，高亮项可解析", async () => {
    const wrapper = mount(YdTreeSelect, {
      props: { modelValue: "", treeData, filterable: true },
      attachTo: document.body,
    });
    const input = wrapper.find("input");
    expect(input.attributes("aria-controls")).toBeUndefined();
    expect(input.attributes("aria-autocomplete")).toBe("list");

    await input.trigger("click");
    await settle();

    expect(input.attributes("aria-expanded")).toBe("true");
    const controlsId = input.attributes("aria-controls");
    expect(controlsId).toBeTruthy();
    expect(document.getElementById(controlsId!)?.getAttribute("role")).toBe("tree");

    await input.trigger("keydown", { key: "ArrowDown" });
    await settle();
    const activeId = input.attributes("aria-activedescendant");
    expect(activeId).toBeTruthy();
    const activeEl = document.getElementById(activeId!);
    expect(activeEl).not.toBeNull();
    expect(activeEl!.getAttribute("role")).toBe("treeitem");

    wrapper.unmount();
  });

  test("非可过滤展示态：键盘可直接展开，两条属性均可解析", async () => {
    const wrapper = mount(YdTreeSelect, {
      props: { modelValue: "", treeData },
      attachTo: document.body,
    });
    const display = wrapper.find('[role="combobox"]');
    expect(display.attributes("aria-expanded")).toBe("false");

    await display.trigger("keydown", { key: "ArrowDown" });
    await settle();

    expect(display.attributes("aria-expanded")).toBe("true");
    expect(
      document.getElementById(display.attributes("aria-controls")!)?.getAttribute("role"),
    ).toBe("tree");

    // 「未展开时方向键只打开、不移动高亮」——与 select 同口径，第二次才巡检
    expect(display.attributes("aria-activedescendant")).toBeUndefined();
    await display.trigger("keydown", { key: "ArrowDown" });
    await settle();
    expect(
      document.getElementById(display.attributes("aria-activedescendant")!)?.getAttribute("role"),
    ).toBe("treeitem");

    wrapper.unmount();
  });

  test("非可过滤展示态：Enter / Space 同样能展开（此前四种按键全部无反应）", async () => {
    for (const key of ["Enter", " "]) {
      const wrapper = mount(YdTreeSelect, {
        props: { modelValue: "", treeData },
        attachTo: document.body,
      });
      const display = wrapper.find('[role="combobox"]');
      await display.trigger("keydown", { key });
      await settle();
      expect(display.attributes("aria-expanded")).toBe("true");
      wrapper.unmount();
      document.body.innerHTML = "";
    }
  });

  test("空数据时键盘仍能展开（早退顺序：打开分支在 nodes 判空之前）", async () => {
    const wrapper = mount(YdTreeSelect, {
      props: { modelValue: "", treeData: [] },
      attachTo: document.body,
    });
    const display = wrapper.find('[role="combobox"]');
    await display.trigger("keydown", { key: "ArrowDown" });
    await settle();
    expect(display.attributes("aria-expanded")).toBe("true");
    wrapper.unmount();
  });
});
