/**
 * YdFileManager 表征测试。
 */
import { expect, test, describe } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { YdFileManager } from "../src/components/base/file-manager/index";
import type { FileItem } from "../src/components/base/file-manager/types";

const data: FileItem[] = [
  {
    id: "f1",
    name: "src",
    type: "folder",
    children: [
      { id: "f1-1", name: "index.ts", type: "file", size: 120 },
      { id: "f1-2", name: "app.vue", type: "file", size: 340 },
    ],
  },
  { id: "f2", name: "readme.md", type: "file", size: 80 },
];

describe("YdFileManager", () => {
  test("renders tree and root grid cards", () => {
    const wrapper = mount(YdFileManager, { props: { data } });
    expect(wrapper.findAll(".yd-folder__node").length).toBeGreaterThan(0);
    // 根级：src 文件夹 + readme.md = 2 卡片
    expect(wrapper.findAll(".yd-file-manager__card").length).toBe(2);
  });

  test("emits select when clicking a card", async () => {
    const wrapper = mount(YdFileManager, { props: { data } });
    await wrapper.findAll(".yd-file-manager__card")[0].trigger("click");
    expect(wrapper.emitted("select")).toBeTruthy();
  });

  test("card is keyboard reachable: Enter and Space both select", async () => {
    const wrapper = mount(YdFileManager, { props: { data } });
    const card = wrapper.findAll(".yd-file-manager__card")[0];
    expect(card.attributes("role")).toBe("button");
    expect(card.attributes("tabindex")).toBe("0");
    expect(card.attributes("aria-label")).toBe("src");
    await card.trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("select")).toBeTruthy();
    await wrapper.findAll(".yd-file-manager__card")[0].trigger("keydown", { key: " " });
    expect(wrapper.emitted("select")).toHaveLength(2);
  });

  test("emits remove from hover action", async () => {
    const wrapper = mount(YdFileManager, { props: { data } });
    const acts = wrapper.findAll(".yd-file-manager__act");
    await acts[acts.length - 1].trigger("click");
    expect(wrapper.emitted("remove")).toBeTruthy();
  });

  test("title prop renders a header spanning the whole root, before tree and grid", () => {
    const wrapper = mount(YdFileManager, { props: { data, title: "我的文件" } });
    const headers = wrapper.findAll(".yd-file-manager__header");
    expect(headers).toHaveLength(1);
    expect(wrapper.find(".yd-file-manager__title").text()).toBe("我的文件");
    // 结构不变量：header 是根元素第一个子节点，其后才是 tree / grid
    const rootChildren = [...wrapper.element.children] as HTMLElement[];
    expect(rootChildren).toHaveLength(3);
    expect(rootChildren[0]!.className).toBe("yd-file-manager__header");
    expect(rootChildren[1]!.className).toBe("yd-file-manager__tree");
    expect(rootChildren[2]!.className).toBe("yd-file-manager__grid");
  });

  test("omitting title renders no header at all (no empty shell)", () => {
    const wrapper = mount(YdFileManager, { props: { data } });
    expect(wrapper.findAll(".yd-file-manager__header")).toHaveLength(0);
    expect(wrapper.findAll(".yd-file-manager__title")).toHaveLength(0);
    // 没有 header 时 tree 仍必须是根的第一个子节点（布局不能错位）
    const rootChildren = [...wrapper.element.children] as HTMLElement[];
    expect(rootChildren).toHaveLength(2);
    expect(rootChildren[0]!.className).toBe("yd-file-manager__tree");
  });

  test("empty-string title is treated as absent", () => {
    const wrapper = mount(YdFileManager, { props: { data, title: "" } });
    expect(wrapper.findAll(".yd-file-manager__header")).toHaveLength(0);
  });
});
