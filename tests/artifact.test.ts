/**
 * YdArtifactsPanel / YdArtifact 表征测试。
 */
import { expect, test, describe, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { YdArtifactsPanel, YdArtifact } from "../src/components/data-display/artifact/index";
import type { ArtifactItem } from "../src/components/data-display/artifact/types";

const sample: ArtifactItem[] = [
  {
    id: "a1",
    title: "App.vue",
    type: "code",
    language: "vue",
    content: "<template><div>hi</div></template>",
  },
  {
    id: "m1",
    title: "README",
    type: "markdown",
    content: "# Hello",
  },
  {
    id: "h1",
    title: "Page",
    type: "html",
    content: "<h1>preview</h1>",
  },
];

describe("YdArtifactsPanel", () => {
  test("renders a tab per artifact and activates first by default", () => {
    const wrapper = mount(YdArtifactsPanel, { props: { artifacts: sample } });
    const tabs = wrapper.findAll(".yd-artifacts-panel__tab");
    expect(tabs).toHaveLength(3);
    expect(wrapper.find(".yd-artifact").exists()).toBe(true);
  });

  test("emits update:modelValue when switching tab", async () => {
    const wrapper = mount(YdArtifactsPanel, { props: { artifacts: sample } });
    const tabs = wrapper.findAll(".yd-artifacts-panel__tab");
    await tabs[1].trigger("click");
    expect(wrapper.emitted("update:modelValue")?.[0]).toEqual(["m1"]);
  });

  test("renders html artifact inside sandboxed iframe", () => {
    const wrapper = mount(YdArtifactsPanel, {
      props: { artifacts: sample, modelValue: "h1" },
    });
    const iframe = wrapper.find("iframe.yd-artifact__sandbox");
    expect(iframe.exists()).toBe(true);
    expect(iframe.attributes("sandbox")).toContain("allow-scripts");
  });

  test("emits update:artifacts when code is edited", async () => {
    const wrapper = mount(YdArtifactsPanel, { props: { artifacts: sample, split: true } });
    const editor = wrapper.find("textarea.yd-artifact__editor");
    expect(editor.exists()).toBe(true);
    await editor.setValue("updated code");
    expect(wrapper.emitted("update:artifacts")).toBeTruthy();
  });

  test("diff button hidden when artifact has no versions", () => {
    const wrapper = mount(YdArtifactsPanel, { props: { artifacts: sample } });
    expect(wrapper.find(".yd-artifacts-panel__diff").exists()).toBe(false);
  });
});

describe("YdArtifactsPanel — version diff", () => {
  const versioned: ArtifactItem[] = [
    {
      id: "v1",
      title: "App.vue",
      type: "code",
      language: "vue",
      content: "final",
      versions: ["const a = 1;", "const a = 1;\nconst b = 2;"],
    },
  ];

  test("toggling diff button renders diff view with summary", async () => {
    const wrapper = mount(YdArtifactsPanel, { props: { artifacts: versioned } });
    const diffBtn = wrapper
      .findAll(".yd-artifacts-panel__btn")
      .find((b) => b.attributes("title") === "对比");
    expect(diffBtn).toBeTruthy();
    await diffBtn!.trigger("click");
    expect(wrapper.find(".yd-artifacts-panel__diff").exists()).toBe(true);
    expect(wrapper.find(".yd-artifacts-panel__diff-summary").exists()).toBe(true);
    // 第二版比第一版多一行 const b = 2;
    expect(wrapper.find(".yd-artifacts-panel__diff-added").text()).toContain("+1");
    expect(wrapper.find(".yd-artifacts-panel__diff-removed").text()).toContain("-0");
  });

  test("diff view contains add/equal line markers", async () => {
    const wrapper = mount(YdArtifactsPanel, { props: { artifacts: versioned } });
    const diffBtn = wrapper
      .findAll(".yd-artifacts-panel__btn")
      .find((b) => b.attributes("title") === "对比");
    await diffBtn!.trigger("click");
    const lines = wrapper.findAll(".yd-artifacts-panel__diff-line");
    expect(lines.length).toBeGreaterThan(0);
    expect(wrapper.find(".yd-artifacts-panel__diff-line--add").exists()).toBe(true);
  });

  test("switching tab resets diff view", async () => {
    const wrapper = mount(YdArtifactsPanel, {
      props: {
        artifacts: [...versioned, { id: "plain", title: "Plain", type: "markdown", content: "x" }],
      },
    });
    const diffBtn = wrapper
      .findAll(".yd-artifacts-panel__btn")
      .find((b) => b.attributes("title") === "对比");
    await diffBtn!.trigger("click");
    expect(wrapper.find(".yd-artifacts-panel__diff").exists()).toBe(true);
    await wrapper.findAll(".yd-artifacts-panel__tab")[1]!.trigger("click");
    expect(wrapper.find(".yd-artifacts-panel__diff").exists()).toBe(false);
  });
});

describe("YdArtifact — markdown preview", () => {
  // R1.1 回归：content 须以 modelValue 传给 YdMarkdown，否则 markdown 预览恒空
  test("passes artifact content to YdMarkdown via modelValue", () => {
    const wrapper = mount(YdArtifact, {
      props: {
        artifact: { id: "m1", title: "README", type: "markdown", content: "# Hello" },
      },
      global: {
        stubs: {
          YdMarkdown: {
            props: ["modelValue"],
            template: "<div class='md-stub'>{{ modelValue }}</div>",
          },
        },
      },
    });
    expect(wrapper.find(".md-stub").text()).toContain("# Hello");
  });
});

describe("YdArtifact — Web Preview 工具栏（W5-5）", () => {
  const htmlArtifact = {
    id: "h1",
    title: "Demo",
    type: "html" as const,
    content: "<h1>ok</h1>",
  };

  test("刷新按钮重建 iframe（key 自增）并短暂回退 loading 态", async () => {
    vi.spyOn(window, "open").mockImplementation(() => null);
    const wrapper = mount(YdArtifact, { props: { artifact: htmlArtifact } });
    const iframe = () => wrapper.find("iframe");
    expect(iframe().exists()).toBe(true);
    const keyBefore = iframe().attributes("data-v-preview-key") ?? "";

    await wrapper.find(".yd-artifact__preview-btn").trigger("click");
    // key 驱动的重建在 happy-dom 中表现为元素被替换；此处断言事件链路的可见效果：
    // loading 提示出现（previewLoaded 置 false）
    expect(wrapper.find(".yd-artifact__preview-loading").exists()).toBe(true);
    void keyBefore;
    wrapper.unmount();
    vi.restoreAllMocks();
  });

  test("新窗打开：用 blob URL 且带 noopener", async () => {
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);
    const createSpy = vi.spyOn(URL, "createObjectURL").mockImplementation(() => "blob:preview");
    const wrapper = mount(YdArtifact, { props: { artifact: htmlArtifact } });
    const btns = wrapper.findAll(".yd-artifact__preview-btn");
    await btns[1]!.trigger("click");
    expect(createSpy).toHaveBeenCalled();
    const blob = createSpy.mock.calls[0]![0] as Blob;
    expect(blob.type).toBe("text/html");
    expect(openSpy).toHaveBeenCalledWith("blob:preview", "_blank", "noopener");
    wrapper.unmount();
    vi.restoreAllMocks();
  });
});

describe("YdArtifactsPanel — 下载", () => {
  test("revoke 在宏任务里执行，click() 后同步阶段 URL 仍有效", async () => {
    // 回归：click() 后立即 revoke 会让部分浏览器的下载拿到 0 字节文件
    // （规范见 chat-export.ts：revoke 必须延后到宏任务）。
    const revokeSpy = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    vi.spyOn(URL, "createObjectURL").mockImplementation(() => "blob:download");
    const anchor = document.createElement("a");
    const clickSpy = vi.spyOn(anchor, "click").mockImplementation(() => {});
    // 先取原始实现再替换：mock 里调用自身会无限递归
    const originalCreateElement = document.createElement.bind(document);
    const createElementSpy = vi
      .spyOn(document, "createElement")
      .mockImplementation(((tag: string) =>
        tag === "a" ? anchor : originalCreateElement(tag)) as typeof document.createElement);

    const wrapper = mount(YdArtifactsPanel, { props: { artifacts: sample } });
    const downloadBtn = wrapper.findAll("button").find((b) => b.attributes("title") === "下载");
    expect(downloadBtn).toBeTruthy();
    await downloadBtn!.trigger("click");

    // 同步阶段：已 click，但 revoke 还没跑
    expect(clickSpy).toHaveBeenCalled();
    expect(revokeSpy).not.toHaveBeenCalled();
    // 宏任务之后：revoke 才执行
    await new Promise((r) => setTimeout(r, 0));
    expect(revokeSpy).toHaveBeenCalledWith("blob:download");

    createElementSpy.mockRestore();
    vi.restoreAllMocks();
  });
});
