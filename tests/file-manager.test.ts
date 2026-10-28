/**
 * YdFileManager 表征测试。
 */
import { expect, test, describe, vi } from "vite-plus/test";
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

describe("YdFileManager — 目录导航与选中态（I6/C1）", () => {
  test("进入文件夹后展示其子项，并出现面包屑", async () => {
    const wrapper = mount(YdFileManager, { props: { data } });
    expect(wrapper.find(".yd-file-manager__breadcrumb").exists()).toBe(false);

    await wrapper.findAll(".yd-file-manager__card")[0].trigger("click"); // src 文件夹
    expect(wrapper.findAll(".yd-file-manager__card")).toHaveLength(2); // index.ts / app.vue
    expect(wrapper.find(".yd-file-manager__breadcrumb").exists()).toBe(true);
    expect(wrapper.find(".yd-file-manager__breadcrumb").text()).toContain("src");
  });

  test("返回上级回到根目录并清空面包屑", async () => {
    const wrapper = mount(YdFileManager, { props: { data } });
    await wrapper.findAll(".yd-file-manager__card")[0].trigger("click");
    await wrapper.find(".yd-file-manager__crumb-back").trigger("click");
    expect(wrapper.findAll(".yd-file-manager__card")).toHaveLength(2); // 回到根：src / readme.md
    expect(wrapper.find(".yd-file-manager__breadcrumb").exists()).toBe(false);
  });

  test("点击根面包屑直接回到根", async () => {
    const wrapper = mount(YdFileManager, { props: { data } });
    await wrapper.findAll(".yd-file-manager__card")[0].trigger("click");
    const crumbs = wrapper.findAll(".yd-file-manager__crumb");
    await crumbs[0]!.trigger("click"); // 「全部文件」
    expect(wrapper.findAll(".yd-file-manager__card")).toHaveLength(2);
  });

  test("选中项带 is-selected 与 aria-pressed", async () => {
    const wrapper = mount(YdFileManager, { props: { data } });
    const first = () => wrapper.findAll(".yd-file-manager__card")[0]!;
    expect(first().classes()).not.toContain("is-selected");
    await first().trigger("click");
    // 进入文件夹后卡片被替换，回根再看选中态
    await wrapper.find(".yd-file-manager__crumb-back").trigger("click");
    const srcCard = wrapper.findAll(".yd-file-manager__card")[0]!;
    expect(srcCard.classes()).toContain("is-selected");
    expect(srcCard.attributes("aria-pressed")).toBe("true");
  });

  test("树节点选中态透传（folder 行高亮）", async () => {
    const wrapper = mount(YdFileManager, { props: { data } });
    await wrapper.find(".yd-folder__row").trigger("click");
    expect(wrapper.find(".yd-folder__row").classes()).toContain("is-selected");
  });

  test("文件夹折叠按钮的 aria-label 走 i18n（不再是裸英文）", () => {
    const wrapper = mount(YdFileManager, { props: { data } });
    const caret = wrapper.find(".yd-folder__caret");
    expect(caret.attributes("aria-label")).toBe("折叠");
  });
});

describe("YdFileManager — 上传入口（I8/C4）", () => {
  test("默认不上传：无上传按钮与 file input（零行为变更）", () => {
    const wrapper = mount(YdFileManager, { props: { data } });
    expect(wrapper.find(".yd-file-manager__upload").exists()).toBe(false);
    expect(wrapper.find(".yd-file-manager__file-input").exists()).toBe(false);
  });

  test("uploadable 开启后渲染上传按钮，点击触发 file input", async () => {
    const wrapper = mount(YdFileManager, { props: { data, uploadable: true } });
    const btn = wrapper.find(".yd-file-manager__upload");
    expect(btn.exists()).toBe(true);

    const input = wrapper.find(".yd-file-manager__file-input");
    const clickSpy = vi.spyOn(input.element as HTMLInputElement, "click");
    await btn.trigger("click");
    expect(clickSpy).toHaveBeenCalled();
    clickSpy.mockRestore();
  });

  test("选择文件后 emit upload（携带文件与当前文件夹）", async () => {
    const wrapper = mount(YdFileManager, { props: { data, uploadable: true } });
    const input = wrapper.find(".yd-file-manager__file-input");
    const files = [new File(["a"], "a.txt", { type: "text/plain" })];
    Object.defineProperty(input.element, "files", { value: files, configurable: true });
    await input.trigger("change");

    const emitted = wrapper.emitted("upload");
    expect(emitted).toBeTruthy();
    expect(emitted![0]![0]).toEqual(files);
    expect(emitted![0]![1]).toBeNull(); // 根目录
  });

  test("进入文件夹后上传目标为该文件夹", async () => {
    const wrapper = mount(YdFileManager, { props: { data, uploadable: true } });
    await wrapper.findAll(".yd-file-manager__card")[0]!.trigger("click"); // 进入 src

    const input = wrapper.find(".yd-file-manager__file-input");
    Object.defineProperty(input.element, "files", {
      value: [new File(["b"], "b.txt")],
      configurable: true,
    });
    await input.trigger("change");

    const target = wrapper.emitted("upload")![0]![1] as FileItem;
    expect(target.name).toBe("src");
  });

  test("accept 透传到 file input", () => {
    const wrapper = mount(YdFileManager, {
      props: { data, uploadable: true, accept: "image/*,.pdf" },
    });
    expect(wrapper.find(".yd-file-manager__file-input").attributes("accept")).toBe("image/*,.pdf");
  });

  test("未选择文件时不 emit", async () => {
    const wrapper = mount(YdFileManager, { props: { data, uploadable: true } });
    const input = wrapper.find(".yd-file-manager__file-input");
    Object.defineProperty(input.element, "files", { value: [], configurable: true });
    await input.trigger("change");
    expect(wrapper.emitted("upload")).toBeFalsy();
  });
});
