/**
 * MarkdownToolbar toolbar component tests.
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import MarkdownToolbar from "../src/components/base/markdown/markdown-toolbar.vue";

describe("MarkdownToolbar", () => {
  test("renders all buttons by default", () => {
    const wrapper = mount(MarkdownToolbar);
    const buttons = wrapper.findAll(".yd-md-toolbar__btn");
    expect(buttons.length).toBeGreaterThanOrEqual(20);
    expect(wrapper.attributes("role")).toBe("toolbar");
  });

  test("toolbars prop filters visible buttons", () => {
    const wrapper = mount(MarkdownToolbar, {
      props: { toolbars: ["bold", "italic"] },
    });
    const buttons = wrapper.findAll(".yd-md-toolbar__btn:not(.yd-md-toolbar__mode-btn)");
    expect(buttons.length).toBe(3);
  });

  test("undo button disabled when canUndo is false", () => {
    const wrapper = mount(MarkdownToolbar, {
      props: { toolbars: ["undo"], canUndo: false },
    });
    const btn = wrapper.find(".yd-md-toolbar__btn");
    expect(btn.attributes("disabled")).toBeDefined();
    expect(btn.classes()).toContain("yd-md-toolbar__btn--disabled");
  });

  test("undo button enabled when canUndo is true", () => {
    const wrapper = mount(MarkdownToolbar, {
      props: { toolbars: ["undo"], canUndo: true },
    });
    expect(wrapper.find(".yd-md-toolbar__btn").attributes("disabled")).toBeUndefined();
  });

  test("redo button disabled when canRedo is false", () => {
    const wrapper = mount(MarkdownToolbar, {
      props: { toolbars: ["redo"], canRedo: false },
    });
    expect(wrapper.find(".yd-md-toolbar__btn").attributes("disabled")).toBeDefined();
  });

  test("undo emits undo event", async () => {
    const wrapper = mount(MarkdownToolbar, {
      props: { toolbars: ["undo"], canUndo: true },
    });
    await wrapper.find(".yd-md-toolbar__btn").trigger("click");
    expect(wrapper.emitted("undo")).toBeTruthy();
  });

  test("redo emits redo event", async () => {
    const wrapper = mount(MarkdownToolbar, {
      props: { toolbars: ["redo"], canRedo: true },
    });
    await wrapper.find(".yd-md-toolbar__btn").trigger("click");
    expect(wrapper.emitted("redo")).toBeTruthy();
  });

  test("h1/h2/h3 emit insert with prefix", async () => {
    for (const [name, prefix] of [
      ["h1", "# "],
      ["h2", "## "],
      ["h3", "### "],
    ]) {
      const wrapper = mount(MarkdownToolbar, {
        props: { toolbars: [name] },
      });
      await wrapper.find(".yd-md-toolbar__btn").trigger("click");
      expect(wrapper.emitted("insert")![0]).toEqual([prefix]);
    }
  });

  test("bold emits wrap with markers", async () => {
    const wrapper = mount(MarkdownToolbar, { props: { toolbars: ["bold"] } });
    await wrapper.find(".yd-md-toolbar__btn").trigger("click");
    expect(wrapper.emitted("wrap")![0]).toEqual(["**", "**"]);
  });

  test("italic emits wrap", async () => {
    const wrapper = mount(MarkdownToolbar, { props: { toolbars: ["italic"] } });
    await wrapper.find(".yd-md-toolbar__btn").trigger("click");
    expect(wrapper.emitted("wrap")![0]).toEqual(["*", "*"]);
  });

  test("strikethrough emits wrap", async () => {
    const wrapper = mount(MarkdownToolbar, { props: { toolbars: ["strikethrough"] } });
    await wrapper.find(".yd-md-toolbar__btn").trigger("click");
    expect(wrapper.emitted("wrap")![0]).toEqual(["~~", "~~"]);
  });

  test("code emits wrap", async () => {
    const wrapper = mount(MarkdownToolbar, { props: { toolbars: ["code"] } });
    await wrapper.find(".yd-md-toolbar__btn").trigger("click");
    expect(wrapper.emitted("wrap")![0]).toEqual(["`", "`"]);
  });

  test("link emits wrap", async () => {
    const wrapper = mount(MarkdownToolbar, { props: { toolbars: ["link"] } });
    await wrapper.find(".yd-md-toolbar__btn").trigger("click");
    expect(wrapper.emitted("wrap")![0]).toEqual(["[", "](url)"]);
  });

  test("image emits wrap", async () => {
    const wrapper = mount(MarkdownToolbar, { props: { toolbars: ["image"] } });
    await wrapper.find(".yd-md-toolbar__btn").trigger("click");
    expect(wrapper.emitted("wrap")![0]).toEqual(["![alt](", ")"]);
  });

  test("quote/ul/ol/task/table/codeblock/hr emit insert", async () => {
    const cases: Array<[string, string]> = [
      ["quote", "> "],
      ["ul", "- "],
      ["ol", "1. "],
      ["task", "- [ ] "],
      ["hr", "\n---\n"],
    ];
    for (const [name, text] of cases) {
      const wrapper = mount(MarkdownToolbar, { props: { toolbars: [name] } });
      await wrapper.find(".yd-md-toolbar__btn").trigger("click");
      expect(wrapper.emitted("insert")![0][0]).toBe(text);
    }
  });

  test("findReplace/emoji/toc/export/print emit their events", async () => {
    for (const name of ["findReplace", "emoji", "toc", "export", "print"]) {
      const wrapper = mount(MarkdownToolbar, { props: { toolbars: [name] } });
      await wrapper.find(".yd-md-toolbar__btn").trigger("click");
      const eventName = name === "findReplace" ? "find-replace" : name === "print" ? "print" : name;
      expect(wrapper.emitted(eventName)).toBeTruthy();
    }
  });

  test("mode switcher emits update:mode", async () => {
    const wrapper = mount(MarkdownToolbar, { props: { toolbars: [] } });
    const editBtn = wrapper.find(".yd-md-toolbar__mode-btn");
    await editBtn.trigger("click");
    expect(wrapper.emitted("update:mode")![0]).toEqual(["edit"]);
  });

  test("fullscreen toggle emits fullscreen", async () => {
    const wrapper = mount(MarkdownToolbar, { props: { toolbars: [] } });
    const btn = wrapper.findAll(".yd-md-toolbar__btn").at(-1)!;
    await btn.trigger("click");
    expect(wrapper.emitted("fullscreen")).toBeTruthy();
  });

  test("theme toggle emits update:theme", async () => {
    const wrapper = mount(MarkdownToolbar, {
      props: { toolbars: ["theme"], theme: "light" },
    });
    await wrapper.find(".yd-md-toolbar__btn").trigger("click");
    expect(wrapper.emitted("update:theme")).toBeTruthy();
    expect(wrapper.emitted("update:theme")![0]).toEqual(["dark"]);
  });

  test("theme dark shows sun icon", () => {
    const wrapper = mount(MarkdownToolbar, {
      props: { toolbars: ["theme"], theme: "dark" },
    });
    const svg = wrapper.find(".yd-md-toolbar__btn svg");
    expect(svg.exists()).toBe(true);
  });

  test("isFullscreen prop changes fullscreen icon", () => {
    const normal = mount(MarkdownToolbar, {
      props: { toolbars: [], isFullscreen: false },
    });
    const full = mount(MarkdownToolbar, {
      props: { toolbars: [], isFullscreen: true },
    });
    expect(normal.html()).not.toBe(full.html());
  });
});
