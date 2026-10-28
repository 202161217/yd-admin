/**
 * YdFolder 测试（T2.1 盲区补齐：此前零覆盖）
 * 递归文件树节点：展开/收起、select 事件冒泡携带被点节点、叶子无 caret。
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdFolder from "../src/components/base/file-manager/folder.vue";
import type { FileItem } from "../src/components/base/file-manager/types";

const tree: FileItem = {
  id: "root",
  name: "项目根",
  type: "folder",
  children: [
    {
      id: "src",
      name: "src",
      type: "folder",
      children: [{ id: "main", name: "main.ts", type: "file" }],
    },
    { id: "readme", name: "README.md", type: "file" },
  ],
};

describe("YdFolder", () => {
  test("渲染节点名称与图标", () => {
    const w = mount(YdFolder, { props: { node: tree } });
    expect(w.text()).toContain("项目根");
    expect(w.find(".yd-folder__icon").exists()).toBe(true);
  });

  test("有子节点时显示 caret，点击可折叠/展开（aria-label 跟随）", async () => {
    const w = mount(YdFolder, { props: { node: tree }, attachTo: document.body });
    const caret = w.find("button");
    expect(caret.exists()).toBe(true);
    // I6/C1：aria-label 由裸英文改走 i18n（fileManager.collapse / expand）
    expect(caret.attributes("aria-label")).toBe("折叠"); // 默认展开
    expect(w.find(".yd-folder__children").exists()).toBe(true);

    await caret.trigger("click");
    expect(caret.attributes("aria-label")).toBe("展开");
    expect(w.find(".yd-folder__children").exists()).toBe(false);

    await caret.trigger("click");
    expect(w.find(".yd-folder__children").exists()).toBe(true);
    w.unmount();
  });

  test("叶子节点无 caret，有占位 spacer", () => {
    const w = mount(YdFolder, { props: { node: { id: "f", name: "a.txt", type: "file" } } });
    expect(w.find("button").exists()).toBe(false);
    expect(w.find(".yd-folder__spacer").exists()).toBe(true);
  });

  test("点击行 emit select 且携带被点击的节点", async () => {
    const w = mount(YdFolder, { props: { node: tree } });
    await w.find(".yd-folder__row").trigger("click");
    expect(w.emitted("select")![0]).toEqual([tree]);
  });

  test("递归渲染：点击子节点 select 携带子节点本身（而非根）", async () => {
    const w = mount(YdFolder, { props: { node: tree }, attachTo: document.body });
    const srcNode = w.findAll(".yd-folder__row").find((r) => r.text().includes("src"))!;
    await srcNode.trigger("click");
    const payload = w.emitted("select")!.at(-1)![0] as FileItem;
    expect(payload.id).toBe("src");
    w.unmount();
  });

  test("孙层级递归渲染（main.ts 出现在展开的子树中）", () => {
    const w = mount(YdFolder, { props: { node: tree }, attachTo: document.body });
    expect(w.text()).toContain("main.ts");
    w.unmount();
  });
});
