/**
 * combobox / listbox 的 idref 接线守卫。
 *
 * 这组用例校验的不是「属性写没写」，而是**写出来的 idref 是否真的解析得到**：
 * `aria-activedescendant` / `aria-controls` 指向不存在的 id 时读屏静默失效，
 * 比不写更糟（自认为播报了、实际什么都没读）。因此每条用例都要求
 * `document.getElementById(...)` 能拿到真实节点。
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdAutoComplete from "../src/components/base/auto-complete/auto-complete.vue";
import YdCascader from "../src/components/base/cascader/cascader.vue";
import YdMention from "../src/components/base/mention/mention.vue";
import YdPromptInput from "../src/components/base/prompt-input/prompt-input.vue";
import YdSelect from "../src/components/base/select/select.vue";
import YdForm from "../src/components/form/form/form.vue";
import YdFormItem from "../src/components/form/form-item/form-item.vue";

async function settle(times = 4) {
  for (let i = 0; i < times; i++) await nextTick();
}

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
});

describe("YdAutoComplete combobox wiring", () => {
  const options = [
    { label: "Apple", value: "apple" },
    { label: "Banana", value: "banana" },
  ];

  test("closed state advertises no dangling references", () => {
    wrapper = mount(YdAutoComplete, { props: { options, placeholder: "Pick" } });
    const input = wrapper.find("input");
    expect(input.attributes("role")).toBe("combobox");
    expect(input.attributes("aria-expanded")).toBe("false");
    expect(input.attributes("aria-haspopup")).toBe("listbox");
    // 未展开 ⇒ 两个 idref 都必须缺省，否则就是悬空引用
    expect(input.attributes("aria-controls")).toBeUndefined();
    expect(input.attributes("aria-activedescendant")).toBeUndefined();
    expect(input.attributes("aria-label")).toBe("Pick");
  });

  test("open state resolves aria-controls and aria-activedescendant to real nodes", async () => {
    wrapper = mount(YdAutoComplete, { props: { options, placeholder: "Pick" } });
    const input = wrapper.find("input");
    await input.trigger("focus");
    await nextTick();

    const controls = input.attributes("aria-controls");
    expect(controls).toBeTruthy();
    const listbox = document.getElementById(controls!);
    expect(listbox).not.toBeNull();
    expect(listbox!.getAttribute("role")).toBe("listbox");
    expect(listbox!.getAttribute("aria-label")).toBe("Pick");

    const active = input.attributes("aria-activedescendant");
    expect(active).toBeTruthy();
    const activeEl = document.getElementById(active!);
    expect(activeEl).not.toBeNull();
    expect(activeEl!.getAttribute("role")).toBe("option");
    // 初始高亮 = 第一项
    expect(activeEl!.textContent).toContain("Apple");
  });

  test("arrow key moves activedescendant to the next option", async () => {
    wrapper = mount(YdAutoComplete, { props: { options } });
    const input = wrapper.find("input");
    await input.trigger("focus");
    await nextTick();
    await input.trigger("keydown", { key: "ArrowDown" });
    await nextTick();

    const activeEl = document.getElementById(input.attributes("aria-activedescendant")!);
    expect(activeEl).not.toBeNull();
    expect(activeEl!.textContent).toContain("Banana");
  });

  test("filtering down to nothing drops both references", async () => {
    wrapper = mount(YdAutoComplete, { props: { options } });
    const input = wrapper.find("input");
    await input.trigger("focus");
    await nextTick();
    await input.setValue("zzz");
    await nextTick();

    expect(document.body.querySelector("[role='listbox']")).toBeNull();
    expect(input.attributes("aria-controls")).toBeUndefined();
    expect(input.attributes("aria-activedescendant")).toBeUndefined();
    expect(input.attributes("aria-expanded")).toBe("false");
  });
});

describe("YdCascader listbox wiring", () => {
  const options = [
    { label: "Zhejiang", value: "zj", children: [{ label: "Hangzhou", value: "hz" }] },
    { label: "Jiangsu", value: "js" },
  ];

  test("options live inside the listbox (no orphans)", async () => {
    wrapper = mount(YdCascader, { props: { options, placeholder: "Area" } });
    await wrapper.find("input").trigger("click");
    await nextTick();

    const listboxes = document.body.querySelectorAll("[role='listbox']");
    expect(listboxes.length).toBe(1);
    const listbox = listboxes[0]!;
    expect(listbox.getAttribute("aria-label")).toBe("Area");
    // 每个 option 都必须是 listbox 的后代 —— orphan option 不被读屏识别为选项
    const optionsInDom = document.body.querySelectorAll("[role='option']");
    expect(optionsInDom.length).toBeGreaterThan(0);
    for (const opt of Array.from(optionsInDom)) {
      expect(listbox.contains(opt)).toBe(true);
    }
  });

  test("aria-controls resolves and activedescendant tracks keyboard highlight", async () => {
    wrapper = mount(YdCascader, { props: { options, placeholder: "Area" } });
    const input = wrapper.find("input");
    await input.trigger("click");
    await nextTick();

    const controls = input.attributes("aria-controls");
    expect(controls).toBeTruthy();
    expect(document.getElementById(controls!)).not.toBeNull();

    const before = input.attributes("aria-activedescendant");
    expect(before).toBeTruthy();
    expect(document.getElementById(before!)!.textContent).toContain("Zhejiang");

    await input.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    const after = input.attributes("aria-activedescendant");
    expect(after).toBeTruthy();
    expect(after).not.toBe(before);
    expect(document.getElementById(after!)!.textContent).toContain("Jiangsu");
  });

  test("descending into a sub-panel repoints activedescendant at the child option", async () => {
    wrapper = mount(YdCascader, { props: { options, placeholder: "Area" } });
    const input = wrapper.find("input");
    await input.trigger("click");
    await nextTick();
    // 第一项有 children ⇒ ArrowRight 进入子面板，高亮重置到子级第 0 项
    await input.trigger("keydown", { key: "ArrowRight" });
    await nextTick();

    const active = input.attributes("aria-activedescendant");
    expect(active).toBeTruthy();
    const el = document.getElementById(active!);
    expect(el).not.toBeNull();
    expect(el!.textContent).toContain("Hangzhou");
  });

  test("closed dropdown drops the references", () => {
    wrapper = mount(YdCascader, { props: { options } });
    const input = wrapper.find("input");
    expect(input.attributes("aria-controls")).toBeUndefined();
    expect(input.attributes("aria-activedescendant")).toBeUndefined();
  });
});

describe("YdCascader search mode keyboard", () => {
  // 搜索模式下 DOM 里渲染的是扁平 `searchResults`，面板并不渲染。
  // 修复前键盘读的是面板的 `focusIndex`，于是上下键改的是一个不可见的列表、
  // 回车什么都不发 —— 搜索模式的键盘通道整体失效，只能鼠标点。
  const options = [
    { label: "Zhejiang", value: "zj", children: [{ label: "Hangzhou", value: "hz" }] },
    { label: "Jiangsu", value: "js", children: [{ label: "Nanjing", value: "nj" }] },
  ];

  async function searchFor(query: string) {
    wrapper = mount(YdCascader, { props: { options, filterable: true } });
    const input = wrapper.find("input");
    await input.trigger("click");
    await nextTick();
    const el = input.element as HTMLInputElement;
    el.value = query;
    await input.trigger("input");
    await nextTick();
    return input;
  }

  test("result ids and activedescendant resolve against the search list", async () => {
    const input = await searchFor("nan");
    const opts = document.body.querySelectorAll("[role='option']");
    expect(opts.length).toBe(1);
    expect(opts[0]!.textContent).toContain("Jiangsu / Nanjing");
    expect(opts[0]!.classList.contains("yd-cascader__option--highlight")).toBe(true);

    const active = input.attributes("aria-activedescendant");
    expect(active).toBeTruthy();
    expect(document.getElementById(active!)).toBe(opts[0]);
  });

  test("Enter picks the highlighted search result", async () => {
    const input = await searchFor("nan");
    await input.trigger("keydown", { key: "Enter" });
    await nextTick();
    expect(wrapper!.emitted("update:modelValue")).toEqual([[["js", "nj"]]]);
    expect(wrapper!.emitted("change")).toEqual([[["js", "nj"]]]);
  });

  test("ArrowDown walks the result list instead of the hidden panels", async () => {
    // 两条都能匹配 "a"：Zhejiang / Jiangsu
    const input = await searchFor("a");
    const before = document.getElementById(input.attributes("aria-activedescendant")!);
    expect(before!.textContent).toContain("Zhejiang / Hangzhou");

    await input.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    const after = document.getElementById(input.attributes("aria-activedescendant")!);
    expect(after).not.toBe(before);
    expect(after!.textContent).toContain("Jiangsu / Nanjing");

    await input.trigger("keydown", { key: "ArrowUp" });
    await nextTick();
    expect(document.getElementById(input.attributes("aria-activedescendant")!)).toBe(before);
  });

  test("editing the query resets the highlight to the first result", async () => {
    const input = await searchFor("a");
    await input.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    const el = input.element as HTMLInputElement;
    el.value = "n";
    await input.trigger("input");
    await nextTick();

    const active = document.getElementById(input.attributes("aria-activedescendant")!);
    expect(active!.textContent).toContain("Zhejiang / Hangzhou");
  });

  test("clearing the query returns to panel mode with panel idrefs", async () => {
    const input = await searchFor("nan");
    const el = input.element as HTMLInputElement;
    el.value = "";
    await input.trigger("input");
    await nextTick();

    const active = document.getElementById(input.attributes("aria-activedescendant")!);
    expect(active).not.toBeNull();
    // 面板第一项是顶层节点，不是搜索结果里的叶子路径
    expect(active!.textContent).toContain("Zhejiang");
    expect(active!.textContent).not.toContain("/");
  });
});

describe("YdMention listbox wiring", () => {
  const options = [{ value: "alice" }, { value: "bob" }];

  async function openDropdown() {
    const input = wrapper!.find("input");
    const el = input.element as HTMLInputElement;
    el.value = "hi @";
    el.setSelectionRange(4, 4);
    await input.trigger("input");
    await wrapper!.setProps({ modelValue: "hi @" });
    return input;
  }

  // Mention 的下拉渲染在组件根内（不像 AutoComplete/Cascader 走 Teleport），
  // 必须 attachTo 真文档，否则 `getElementById` 在脱离的容器里查不到节点
  test("combobox attributes resolve once the dropdown opens", async () => {
    wrapper = mount(YdMention, { props: { options, modelValue: "" }, attachTo: document.body });
    const input = await openDropdown();

    expect(input.attributes("role")).toBe("combobox");
    expect(input.attributes("aria-expanded")).toBe("true");
    expect(input.attributes("aria-haspopup")).toBe("listbox");

    const controls = input.attributes("aria-controls");
    expect(controls).toBeTruthy();
    const listbox = document.getElementById(controls!);
    expect(listbox).not.toBeNull();
    expect(listbox!.getAttribute("role")).toBe("listbox");
    // 没传 placeholder ⇒ 回落到本地化的可访问名，不能是空串
    expect(listbox!.getAttribute("aria-label")).toBeTruthy();

    const active = input.attributes("aria-activedescendant");
    expect(active).toBeTruthy();
    expect(document.getElementById(active!)!.textContent).toContain("alice");
  });

  test("ArrowDown repoints activedescendant", async () => {
    wrapper = mount(YdMention, { props: { options, modelValue: "" }, attachTo: document.body });
    const input = await openDropdown();
    vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(() => {});
    await input.trigger("keydown", { key: "ArrowDown" });

    const active = input.attributes("aria-activedescendant");
    expect(document.getElementById(active!)!.textContent).toContain("bob");
    vi.restoreAllMocks();
  });

  test("empty result keeps the listbox but drops activedescendant", async () => {
    wrapper = mount(YdMention, { props: { options, modelValue: "" }, attachTo: document.body });
    const input = wrapper.find("input");
    const el = input.element as HTMLInputElement;
    el.value = "hi @zzz";
    el.setSelectionRange(7, 7);
    await input.trigger("input");
    await wrapper.setProps({ modelValue: "hi @zzz" });

    // 下拉仍渲染「无匹配项」提示，但没有任何 option ⇒ idref 必须缺省
    expect(input.attributes("aria-expanded")).toBe("true");
    expect(input.attributes("aria-controls")).toBeTruthy();
    expect(input.attributes("aria-activedescendant")).toBeUndefined();
  });
});

describe("YdPromptInput combobox wiring", () => {
  const commands = [
    { key: "clear", label: "Clear", description: "清空会话" },
    { key: "retry", label: "Retry", description: "重试上一条" },
  ];

  // 命令菜单同样渲染在组件内部，不在 Teleport 里
  test("command menu idrefs resolve while the menu is open", async () => {
    wrapper = mount(YdPromptInput, {
      props: { commands, commandTrigger: "/" },
      attachTo: document.body,
    });
    const textarea = wrapper.find("textarea");
    await textarea.trigger("focus");
    const el = textarea.element as HTMLTextAreaElement;
    el.value = "/";
    el.setSelectionRange(1, 1);
    await textarea.trigger("input");
    await nextTick();

    const controls = textarea.attributes("aria-controls");
    expect(controls).toBeTruthy();
    const listbox = document.getElementById(controls!);
    expect(listbox).not.toBeNull();
    expect(listbox!.getAttribute("role")).toBe("listbox");

    const active = textarea.attributes("aria-activedescendant");
    expect(active).toBeTruthy();
    const activeEl = document.getElementById(active!);
    expect(activeEl).not.toBeNull();
    expect(activeEl!.getAttribute("role")).toBe("option");
    expect(activeEl!.textContent).toContain("Clear");
  });

  test("closed menus expose no references", () => {
    wrapper = mount(YdPromptInput, { props: {} });
    const textarea = wrapper.find("textarea");
    expect(textarea.attributes("aria-controls")).toBeUndefined();
    expect(textarea.attributes("aria-activedescendant")).toBeUndefined();
  });
});

/**
 * `YdSelect` 是 17 个 `role="listbox"` 站点里唯一没有可访问名的那个 ——
 * `aria-label` / `aria-labelledby` 两条通道都是 null，读屏只念「列表」。
 * 同族（auto-complete / cascader / mention / time-picker / transfer）全都有名，
 * 而 `select.vue` 自己的非可过滤 combobox 触发器早就写对了两条通道，唯独没给 listbox。
 *
 * 另两处同族缺口：
 * ① option 只有 `option--disabled` 这个 **CSS 修饰类**，`aria-disabled` 为 null ——
 *    辅助技术不知道该项不可选，而 `handleSelect` 首行就静默 `return`；
 *    transfer / tree-select / date-range-picker / calendar 全都有 `aria-disabled`。
 * ② ArrowDown / ArrowUp 只跳组标题、不跳 disabled 项 ⇒ `aria-activedescendant`
 *    落在不可达选项上，Enter 零反馈（round-198 的「死胡同焦点」族）。
 */
describe("YdSelect listbox 可访问名与 disabled 语义", () => {
  const withDisabled = [
    { label: "Apple", value: "apple" },
    { label: "Banana", value: "banana", disabled: true },
    { label: "Cherry", value: "cherry" },
  ];

  test("listbox 拿到显式 aria-label（此前两条通道都是 null）", async () => {
    const wrapper = mount(YdSelect, {
      props: { modelValue: "", options: withDisabled, ariaLabel: "Fruit" },
      attachTo: document.body,
    });
    await wrapper.find('[role="combobox"]').trigger("keydown", { key: "ArrowDown" });
    await settle();

    const listbox = document.querySelector('[role="listbox"]');
    expect(listbox).not.toBeNull();
    expect(listbox!.getAttribute("aria-label")).toBe("Fruit");

    wrapper.unmount();
  });

  test("未显式给 ariaLabel 时回落到 label，名称不能是空串", async () => {
    const wrapper = mount(YdSelect, {
      props: { modelValue: "", options: withDisabled, label: "水果" },
      attachTo: document.body,
    });
    await wrapper.find('[role="combobox"]').trigger("keydown", { key: "ArrowDown" });
    await settle();

    expect(document.querySelector('[role="listbox"]')!.getAttribute("aria-label")).toBe("水果");

    wrapper.unmount();
  });

  test("YdFormItem 内走 aria-labelledby 指向字段标签，且不残留 aria-label", async () => {
    const wrapper = mount(
      {
        components: { YdForm, YdFormItem, YdSelect },
        template: `
          <YdForm :model="{ f: '' }">
            <YdFormItem label="Fruit" prop="f">
              <YdSelect v-model="m" :options="options" />
            </YdFormItem>
          </YdForm>`,
        data: () => ({ m: "", options: withDisabled }),
      },
      { attachTo: document.body },
    );
    await wrapper.find('[role="combobox"]').trigger("keydown", { key: "ArrowDown" });
    await settle();

    const listbox = document.querySelector('[role="listbox"]')!;
    const labelledby = listbox.getAttribute("aria-labelledby");
    // aria-label 优先级更高，并存会把表单字段名盖掉
    expect(listbox.getAttribute("aria-label")).toBeNull();
    expect(labelledby).toBeTruthy();
    expect(document.getElementById(labelledby!)?.textContent?.trim()).toBe("Fruit");

    wrapper.unmount();
  });

  test("disabled 选项带 aria-disabled，可选选项不带", async () => {
    const wrapper = mount(YdSelect, {
      props: { modelValue: "", options: withDisabled },
      attachTo: document.body,
    });
    await wrapper.find('[role="combobox"]').trigger("keydown", { key: "ArrowDown" });
    await settle();

    const byLabel = new Map(
      Array.from(document.querySelectorAll('[role="option"]')).map((el) => [
        el.textContent?.trim(),
        el.getAttribute("aria-disabled"),
      ]),
    );
    expect(byLabel.get("Banana")).toBe("true");
    expect(byLabel.get("Apple")).toBeNull();
    expect(byLabel.get("Cherry")).toBeNull();

    wrapper.unmount();
  });

  test("方向键跳过 disabled 项（Apple → Cherry，不落在 Banana）", async () => {
    const wrapper = mount(YdSelect, {
      props: { modelValue: "", options: withDisabled },
      attachTo: document.body,
    });
    const trigger = wrapper.find('[role="combobox"]');

    const activeText = () => {
      const id = trigger.attributes("aria-activedescendant");
      return id ? document.getElementById(id)?.textContent?.trim() : undefined;
    };

    await trigger.trigger("keydown", { key: "ArrowDown" }); // 只打开
    await settle();
    await trigger.trigger("keydown", { key: "ArrowDown" });
    await settle();
    expect(activeText()).toBe("Apple");

    await trigger.trigger("keydown", { key: "ArrowDown" });
    await settle();
    expect(activeText()).toBe("Cherry");

    // ArrowUp 同样跳过 Banana
    await trigger.trigger("keydown", { key: "ArrowUp" });
    await settle();
    expect(activeText()).toBe("Apple");

    wrapper.unmount();
  });

  test("全部可选时方向键行为不变（负向对照）", async () => {
    const plain = [
      { label: "Apple", value: "apple" },
      { label: "Banana", value: "banana" },
    ];
    const wrapper = mount(YdSelect, {
      props: { modelValue: "", options: plain },
      attachTo: document.body,
    });
    const trigger = wrapper.find('[role="combobox"]');
    await trigger.trigger("keydown", { key: "ArrowDown" });
    await settle();
    await trigger.trigger("keydown", { key: "ArrowDown" });
    await settle();
    const id = trigger.attributes("aria-activedescendant");
    expect(document.getElementById(id!)?.textContent?.trim()).toBe("Apple");
    await trigger.trigger("keydown", { key: "ArrowDown" });
    await settle();
    expect(
      document.getElementById(trigger.attributes("aria-activedescendant")!)?.textContent?.trim(),
    ).toBe("Banana");

    wrapper.unmount();
  });
});
