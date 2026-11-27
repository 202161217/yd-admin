/**
 * `YdTree` 的键盘游标契约（第一百九十八轮）。
 *
 * 修复前的实测缺陷：
 * 1. 根元素 `role="tree" tabindex="0"` 却**没有 `aria-activedescendant`**，
 *    `treeitem` 也**没有 `id`** —— 焦点停在容器上，读屏无从得知键盘停在哪一项；
 * 2. 键盘方向键直接改写 `selectedKeys` 并 emit `select`/`select-change`，
 *    于是「移动焦点」与「改变选中」被绑成同一件事（APG tree 模式下两者是不同动作）；
 * 3. 键盘这条通道绕过了 `selectConfig.selectable: false` —— 鼠标点击会被
 *    `handleSelect` 拦住，方向键却能选中；
 * 4. 不跳过 `disabled` 节点。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTree from "../src/components/data-display/tree/tree.vue";
import YdTreeSelect from "../src/components/base/tree-select/tree-select.vue";

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
});

const data = [
  {
    key: "1",
    title: "Parent",
    children: [
      { key: "1-1", title: "Child A" },
      { key: "1-2", title: "Child B" },
    ],
  },
  { key: "2", title: "Sibling" },
];

function root() {
  return wrapper!.find("[role='tree']");
}

function activeKey(): string | null | undefined {
  const id = root().attributes("aria-activedescendant");
  if (!id) return id;
  const el = document.getElementById(id);
  expect(el, "aria-activedescendant 必须指向真实节点").not.toBeNull();
  return el!.getAttribute("data-node-key");
}

async function press(key: string) {
  await root().trigger("keydown", { key });
  await nextTick();
}

describe("YdTree 键盘游标（aria-activedescendant 模式）", () => {
  test("每个 treeitem 都有全局唯一的 id，可被 aria-activedescendant 引用", async () => {
    wrapper = mount(YdTree, {
      props: { data, treeConfig: { defaultExpandAll: true } },
      attachTo: document.body,
    });
    await nextTick();

    const items = wrapper.findAll("[role='treeitem']");
    expect(items.length).toBe(4);
    const ids = items.map((i) => i.attributes("id"));
    for (const id of ids) {
      expect(id, "每个 treeitem 都需要 id").toBeTruthy();
      expect(document.getElementById(id!)).not.toBeNull();
    }
    expect(new Set(ids).size, "同页多棵树的 id 不得冲突").toBe(ids.length);
  });

  test("ArrowDown 把游标移到下一项，且不改变选中", async () => {
    wrapper = mount(YdTree, {
      props: { data, treeConfig: { defaultExpandAll: true } },
      attachTo: document.body,
    });
    await nextTick();

    // 正对照：起始无游标
    expect(root().attributes("aria-activedescendant")).toBeUndefined();

    await press("ArrowDown");
    expect(activeKey()).toBe("1");
    await press("ArrowDown");
    expect(activeKey()).toBe("1-1");
    await press("ArrowDown");
    expect(activeKey()).toBe("1-2");

    // 方向键不写选中 —— aria-selected 全为 false
    const selected = wrapper
      .findAll("[role='treeitem']")
      .filter((i) => i.attributes("aria-selected") === "true");
    expect(selected.length).toBe(0);
  });

  test("方向键不 emit select / select-change", async () => {
    wrapper = mount(YdTree, {
      props: { data, treeConfig: { defaultExpandAll: true } },
      attachTo: document.body,
    });
    await nextTick();

    for (const key of ["ArrowDown", "ArrowDown", "ArrowUp", "Home", "End"]) await press(key);

    expect(wrapper.emitted("select"), "导航不是选中动作").toBeUndefined();
    expect(wrapper.emitted("select-change")).toBeUndefined();
  });

  test("selectable:false 时方向键与空格都不产生选中（旧实现绕过了这条判据）", async () => {
    wrapper = mount(YdTree, {
      props: {
        data,
        treeConfig: { defaultExpandAll: true },
        selectConfig: { selectable: false },
      },
      attachTo: document.body,
    });
    await nextTick();

    await press("ArrowDown");
    await press("Enter");
    await press(" ");

    // 游标照常移动（那是导航），但选中面必须完全干净
    expect(activeKey()).toBe("1");
    expect(wrapper.emitted("select")).toBeUndefined();
    expect(wrapper.emitted("select-change")).toBeUndefined();
    expect(
      wrapper.findAll("[role='treeitem']").some((i) => i.attributes("aria-selected") === "true"),
    ).toBe(false);
  });

  test("空格选中游标节点，方向键之后不改变已选", async () => {
    wrapper = mount(YdTree, {
      props: { data, treeConfig: { defaultExpandAll: true } },
      attachTo: document.body,
    });
    await nextTick();

    await press("ArrowDown");
    expect(activeKey()).toBe("1");
    await press(" ");
    expect(wrapper.emitted("select")?.length, "空格是键盘侧的选中通道").toBe(1);

    const selectedAfterSpace = wrapper.findAll("[role='treeitem'][aria-selected='true']");
    expect(selectedAfterSpace.length).toBe(1);
    expect(selectedAfterSpace[0]!.attributes("data-node-key")).toBe("1");

    // 再往下走一格：选中不动，游标前进
    await press("ArrowDown");
    expect(activeKey()).toBe("1-1");
    const selectedAfterArrow = wrapper.findAll("[role='treeitem'][aria-selected='true']");
    expect(selectedAfterArrow.length, "导航不改变选中").toBe(1);
    expect(selectedAfterArrow[0]!.attributes("data-node-key")).toBe("1");
  });

  test("有复选框时空格改为勾选，不产生选中", async () => {
    wrapper = mount(YdTree, {
      props: { data, checkConfig: { showCheckbox: true } },
      attachTo: document.body,
    });
    await nextTick();

    await press("ArrowDown");
    await press(" ");
    expect(wrapper.emitted("check")?.length, "空格走勾选通道").toBe(1);
    expect(wrapper.emitted("select"), "勾选不等于选中").toBeUndefined();
  });

  test("游标所在节点 disabled 时空格无效", async () => {
    // 直接让起点落在禁用项上：用 selectedKeys 把游标起点钉在 b，再按空格
    const withDisabled = [
      { key: "a", title: "A" },
      { key: "b", title: "B", disabled: true },
    ];
    wrapper = mount(YdTree, {
      props: { data: withDisabled, selectConfig: { defaultSelectedKeys: ["b"] } },
      attachTo: document.body,
    });
    await nextTick();

    await press(" ");
    expect(wrapper.emitted("select"), "禁用节点不可选中").toBeUndefined();
  });

  test("方向键跳过 disabled 节点", async () => {
    const withDisabled = [
      { key: "a", title: "A" },
      { key: "b", title: "B", disabled: true },
      { key: "c", title: "C" },
    ];
    wrapper = mount(YdTree, { props: { data: withDisabled }, attachTo: document.body });
    await nextTick();

    await press("ArrowDown");
    expect(activeKey(), "首个可聚焦节点").toBe("a");

    // 正对照：跳过 b 直接到 c
    await press("ArrowDown");
    expect(activeKey(), "disabled 节点必须被跳过").toBe("c");

    // 反向：向上同样跳过
    await press("ArrowUp");
    expect(activeKey()).toBe("a");
  });

  test("所有节点都 disabled 时游标停在 undefined（不产生悬空 idref）", async () => {
    const allDisabled = [
      { key: "a", title: "A", disabled: true },
      { key: "b", title: "B", disabled: true },
    ];
    wrapper = mount(YdTree, { props: { data: allDisabled }, attachTo: document.body });
    await nextTick();

    await press("ArrowDown");
    expect(root().attributes("aria-activedescendant")).toBeUndefined();
  });

  test("边界不回绕：末项再按 ArrowDown 停在原地", async () => {
    wrapper = mount(YdTree, { props: { data }, attachTo: document.body });
    await nextTick();

    await press("End");
    expect(activeKey()).toBe("2");
    await press("ArrowDown");
    expect(activeKey(), "不回绕到首项").toBe("2");
  });

  test("ArrowRight 先展开、再进入第一个子节点；ArrowLeft 先折叠、再回父节点", async () => {
    wrapper = mount(YdTree, { props: { data }, attachTo: document.body });
    await nextTick();

    await press("ArrowDown");
    expect(activeKey()).toBe("1");

    // 折叠态：展开
    await press("ArrowRight");
    expect(
      wrapper.find("[role='treeitem'][data-node-key='1']").attributes("aria-expanded"),
      "第一次 Right 应展开",
    ).toBe("true");
    expect(activeKey(), "展开不移动游标").toBe("1");

    // 已展开：进入第一个子节点
    await press("ArrowRight");
    expect(activeKey(), "第二次 Right 进入首个子节点").toBe("1-1");

    // 叶子：ArrowLeft 回到父节点
    await press("ArrowLeft");
    expect(activeKey()).toBe("1");
    expect(
      wrapper.find("[role='treeitem'][data-node-key='1']").attributes("aria-expanded"),
      "游标在已展开父节点上时 Left 只回退不折叠",
    ).toBe("true");

    // 已在父节点上：折叠
    await press("ArrowLeft");
    expect(
      wrapper.find("[role='treeitem'][data-node-key='1']").attributes("aria-expanded"),
      "第二次 Left 折叠",
    ).toBe("false");
  });

  test("光标节点带 --focused 类，视觉落点与选中态分离", async () => {
    wrapper = mount(YdTree, {
      props: { data, selectConfig: { defaultSelectedKeys: ["2"] } },
      attachTo: document.body,
    });
    await nextTick();

    await press("ArrowUp");
    const focused = wrapper.findAll(".yd-tree-node--focused");
    expect(focused.length, "同一时刻只有一个键盘游标").toBe(1);
    expect(focused[0]!.attributes("data-node-key")).toBe("1");

    // 选中仍在「2」，游标在「1」—— 两者互不影响
    const selected = wrapper.findAll("[role='treeitem'][aria-selected='true']");
    expect(selected.length).toBe(1);
    expect(selected[0]!.attributes("data-node-key")).toBe("2");
  });

  test("鼠标点击设选中，之后方向键从该项继续导航（游标起点回落选中项）", async () => {
    wrapper = mount(YdTree, {
      props: { data, treeConfig: { defaultExpandAll: true } },
      attachTo: document.body,
    });
    await nextTick();

    // 无 focusedKey 时起点回落 selectedKeys[0]
    await wrapper
      .find("[role='treeitem'][data-node-key='1-1'] .yd-tree-node__content")
      .trigger("click");
    await nextTick();
    await press("ArrowDown");
    expect(activeKey(), "从选中项继续").toBe("1-2");
  });
});

describe("YdTreeSelect 键盘游标跳过禁用项", () => {
  const mixed = [
    { key: "a", title: "A" },
    { key: "b", title: "B", disabled: true },
    { key: "c", title: "C" },
  ];

  test("ArrowDown 跳过 disabled 项，正对照到相邻可用项", async () => {
    wrapper = mount(YdTreeSelect, { props: { treeData: mixed }, attachTo: document.body });
    const display = wrapper.find(".yd-tree-select__display");
    await display.trigger("click");
    await nextTick();

    await display.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    const first = document.body.querySelector(".yd-tree-select__node--focused");
    expect(first, "首个可聚焦项").not.toBeNull();
    expect(first!.textContent).toContain("A");

    await display.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    const second = document.body.querySelector(".yd-tree-select__node--focused");
    expect(second, "disabled 项必须被跳过").not.toBeNull();
    expect(second!.textContent).toContain("C");
  });

  test("全部 disabled 时游标停在初始值（不随机高亮第一项）", async () => {
    const allDisabled = [
      { key: "a", title: "A", disabled: true },
      { key: "b", title: "B", disabled: true },
    ];
    wrapper = mount(YdTreeSelect, { props: { treeData: allDisabled }, attachTo: document.body });
    const display = wrapper.find(".yd-tree-select__display");
    await display.trigger("click");
    await nextTick();

    await display.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    expect(document.body.querySelector(".yd-tree-select__node--focused")).toBeNull();
  });
});
