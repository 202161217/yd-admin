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

  test("emits remove from hover action", async () => {
    const wrapper = mount(YdFileManager, { props: { data } });
    const acts = wrapper.findAll(".yd-file-manager__act");
    await acts[acts.length - 1].trigger("click");
    expect(wrapper.emitted("remove")).toBeTruthy();
  });
});
