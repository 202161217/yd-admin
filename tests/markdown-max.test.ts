import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdMarkdown from "../src/components/base/markdown/markdown.vue";

vi.mock("marked", () => ({
  Marked: class {
    use() {
      return this;
    }
    Renderer = class {
      code = () => "";
      listitem = () => "";
      heading = ({ text, depth }: { text: string; depth: number }) => {
        const id = text.toLowerCase().replace(/[^\w]+/g, "-");
        return `<h${depth} id="${id}">${text}</h${depth}>`;
      };
      link = ({ href, text }: { href: string; text: string }) => `<a href="${href}">${text}</a>`;
      image = ({ href, text }: { href?: string; text?: string }) =>
        `<img src="${href ?? ""}" alt="${text ?? ""}">`;
    };
    parse(val: string) {
      return val
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/\*(.+?)\*/g, "<em>$1</em>")
        .replace(/^### (.+)$/gm, '<h3 id="$1">$1</h3>')
        .replace(/^## (.+)$/gm, '<h2 id="$1">$1</h2>')
        .replace(/^# (.+)$/gm, '<h1 id="$1">$1</h1>')
        .replace(/\n/g, "<br>");
    }
  },
}));

describe("YdMarkdown-max", () => {
  let w: ReturnType<typeof mount>;
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    w?.unmount();
    document.body.innerHTML = "";
  });

  test("renders preview by default", () => {
    w = mount(YdMarkdown);
    expect(w.find(".yd-markdown").exists()).toBe(true);
    expect(w.find("textarea").exists()).toBe(false);
  });

  test("editable shows textarea+toolbar", () => {
    w = mount(YdMarkdown, { props: { editable: true } });
    expect(w.find("textarea").exists()).toBe(true);
    expect(w.find("[role=toolbar]").exists()).toBe(true);
  });

  test("showToolbar=false hides toolbar", () => {
    w = mount(YdMarkdown, { props: { editable: true, showToolbar: false } });
    expect(w.find("[role=toolbar]").exists()).toBe(false);
  });

  test("showStats=false hides stats", () => {
    w = mount(YdMarkdown, { props: { editable: true, showStats: false } });
    expect(w.find(".yd-markdown__stats-bar").exists()).toBe(false);
  });

  test("size prop class", () => {
    w = mount(YdMarkdown, { props: { size: "small" } });
    expect(w.find(".yd-markdown").classes()).toContain("yd-markdown--small");
  });

  test("fullscreen class", () => {
    w = mount(YdMarkdown, { props: { fullscreen: true } });
    expect(w.find(".yd-markdown").classes()).toContain("is-fullscreen");
  });

  test("theme dark class", () => {
    w = mount(YdMarkdown, { props: { theme: "dark" } });
    expect(w.find(".yd-markdown").classes()).toContain("yd-markdown--dark");
  });

  test("modelValue renders in preview", async () => {
    w = mount(YdMarkdown, { props: { modelValue: "# Title" } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const c = w.find(".yd-markdown__content");
    expect(c.exists()).toBe(true);
    expect(c.text()).toContain("Title");
  });

  test("getValue returns value", () => {
    w = mount(YdMarkdown, { props: { modelValue: "hello" } });
    expect(w.vm.getValue()).toBe("hello");
  });

  test("setValue updates", async () => {
    w = mount(YdMarkdown, { props: { editable: true } });
    w.vm.setValue("new text");
    await nextTick();
    expect(w.emitted("update:modelValue")).toBeTruthy();
    expect(w.emitted("update:modelValue")![0]).toEqual(["new text"]);
  });

  test("getStats", () => {
    w = mount(YdMarkdown, { props: { modelValue: "one two three", editable: true } });
    const s = w.vm.getStats();
    expect(s.words).toBe(3);
    expect(s.chars).toBe(13);
  });

  test("toggleFullscreen emits", async () => {
    w = mount(YdMarkdown);
    w.vm.toggleFullscreen();
    await nextTick();
    expect(w.emitted("update:fullscreen")).toBeTruthy();
    expect(w.emitted("update:fullscreen")![0]).toEqual([true]);
  });

  test("placeholder prop", () => {
    w = mount(YdMarkdown, { props: { editable: true, placeholder: "Type here..." } });
    expect(w.find("textarea").attributes("placeholder")).toBe("Type here...");
  });

  test("showToc renders toc", async () => {
    w = mount(YdMarkdown, { props: { showToc: true, modelValue: "## First\n## Second" } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    expect(w.find(".yd-markdown__toc").exists()).toBe(true);
  });

  test("insertText via exposed", async () => {
    w = mount(YdMarkdown, { props: { editable: true } });
    await nextTick();
    w.vm.insertText("test");
    await nextTick();
    expect(w.emitted("update:modelValue")).toBeTruthy();
    const e = w.emitted("update:modelValue")!;
    expect(e[e.length - 1][0]).toContain("test");
  });

  test("wrapSelection via exposed", async () => {
    w = mount(YdMarkdown, { props: { editable: true } });
    await nextTick();
    w.vm.wrapSelection("**", "**");
    await nextTick();
    expect(w.emitted("update:modelValue")).toBeTruthy();
  });

  test("undo/redo exposed", async () => {
    vi.useFakeTimers();
    w = mount(YdMarkdown, { props: { editable: true, modelValue: "a" } });
    await nextTick();
    const vm = w.vm as any;

    // 空白历史（只有初始一条）：undo 与 redo 都是 no-op —— 不 emit、值不变
    vm.undo();
    vm.redo();
    await nextTick();
    expect(vm.getValue()).toBe("a");
    expect(w.emitted("update:modelValue")).toBeFalsy();

    // 造出两条历史（>300ms 间隔，避免被 batch 合并成一条）
    await vi.advanceTimersByTimeAsync(400);
    vm.setValue("b");
    await nextTick();
    await vi.advanceTimersByTimeAsync(400);

    vm.undo();
    await nextTick();
    expect(vm.getValue()).toBe("a");
    vm.redo();
    await nextTick();
    expect(vm.getValue()).toBe("b");
    // undo/redo 都经由 onUpdate 回写，因此都会 emit update:modelValue
    expect(w.emitted("update:modelValue")!.map((args) => args[0])).toEqual(["b", "a", "b"]);
  });

  test("printPreview exposed", async () => {
    w = mount(YdMarkdown, { props: { editable: true, modelValue: "# Print" } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    expect(typeof w.vm.printPreview).toBe("function");
  });

  test("exportMd exposed", () => {
    w = mount(YdMarkdown, { props: { editable: true, modelValue: "# Export" } });
    expect(typeof w.vm.exportMd).toBe("function");
  });

  test("split mode renders both panels", async () => {
    w = mount(YdMarkdown, { props: { editable: true, modelValue: "Split content" } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const btns = w.findAll(".yd-md-toolbar__mode-btn");
    if (btns.length >= 3) {
      await btns[2].trigger("click");
      await nextTick();
      expect(w.find(".yd-markdown__split-editor").exists()).toBe(true);
      expect(w.find(".yd-markdown__split-preview").exists()).toBe(true);
    }
  });

  test("theme=auto resolves", () => {
    w = mount(YdMarkdown, { props: { theme: "auto" } });
    expect(w.find(".yd-markdown").exists()).toBe(true);
  });

  test("change emits on input", async () => {
    w = mount(YdMarkdown, { props: { editable: true } });
    await nextTick();
    const ta = w.find("textarea");
    expect(ta.exists(), "ta 应渲染（否则本用例无意义）").toBe(true);
    await ta.setValue("changed");
    await nextTick();
    expect(w.emitted("change")).toBeTruthy();
  });

  test("showToc=true with headings click", async () => {
    w = mount(YdMarkdown, { props: { showToc: true, modelValue: "# A\n## B\n### C" } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const item = w.find(".yd-markdown__toc-item");
    if (item.exists()) await item.trigger("click");
    expect(w.find(".yd-markdown").exists()).toBe(true);
  });

  test("fullscreen prop=true on mount", () => {
    w = mount(YdMarkdown, { props: { fullscreen: true } });
    expect(w.find(".is-fullscreen").exists()).toBe(true);
  });

  test("handleEscapeKey on Escape while fullscreen", async () => {
    w = mount(YdMarkdown, { props: { fullscreen: true } });
    await nextTick();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await nextTick();
    expect(w.emitted("update:fullscreen")).toBeTruthy();
  });
});
